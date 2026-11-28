import type {
  CircuitBreakerState,
  ClassifiedThread,
  ConvergenceState,
  GateVerdict,
  PullRequestSnapshot,
  TruceConfig,
} from "./types.js";
import { classifyThread } from "./classifier.js";
import {
  computeAttentionState,
  computeRoundMilestones,
  resolveThreadOriginRound,
} from "./rounds.js";

const SYNC_RESOLVED_RE = /(?:^|\n)\s*\/sync-resolved(?:\s+(.*))?/i;

function toMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Finds the most recent `/sync-resolved [note]` comment on the PR.
 */
function findLatestSyncResolution(pr: PullRequestSnapshot): {
  at: string;
  ms: number;
  note?: string;
} | null {
  let latest: { at: string; ms: number; note?: string } | null = null;

  for (const comment of pr.issueComments) {
    const match = comment.body.match(SYNC_RESOLVED_RE);
    if (match) {
      const ms = toMs(comment.createdAt);
      if (!latest || ms > latest.ms) {
        latest = {
          at: comment.createdAt,
          ms,
          note: match[1]?.trim() || undefined,
        };
      }
    }
  }
  return latest;
}

/**
 * Evaluates the full PR convergence state machine cleanly without any I/O.
 */
export function evaluateConvergence(
  pr: PullRequestSnapshot,
  config: TruceConfig,
): ConvergenceState {
  const milestones = computeRoundMilestones(pr, config);
  const currentRound = milestones.length;

  // Determine which files were modified AFTER lock_contract_round started (for accurate scope-creep detection)
  const lockMilestone = milestones.find((m) => m.round === config.lock_contract_round);
  const lockMs = lockMilestone ? toMs(lockMilestone.startedAt) : null;
  const filesModifiedAfterLock = new Set<string>();
  let hasCommitFileData = false;

  if (lockMs !== null) {
    for (const commit of pr.commits) {
      if (toMs(commit.committedAt) > lockMs && commit.changedFiles && commit.changedFiles.length > 0) {
        hasCommitFileData = true;
        for (const f of commit.changedFiles) {
          filesModifiedAfterLock.add(f);
        }
      }
    }
  }

  // Classify every review thread
  const classifiedThreads: ClassifiedThread[] = pr.threads.map((thread) => {
    const root = thread.comments[0];
    const originRound = root
      ? resolveThreadOriginRound(root.createdAt, milestones)
      : Math.max(1, currentRound);

    const cls = classifyThread(thread, originRound, config);
    const isLockedContractItem =
      cls.severity === "blocking" && originRound <= config.lock_contract_round;

    // Scope creep: brand-new thread opened AFTER lock_contract_round on an untouched file (or non-critical new nit/comment)
    let isScopeCreep = false;
    if (originRound > config.lock_contract_round && !thread.isResolved && !cls.isDeferred) {
      if (hasCommitFileData) {
        // File wasn't touched after lock round -> definitely scope creep!
        if (!filesModifiedAfterLock.has(thread.path)) {
          isScopeCreep = true;
        }
      } else {
        // Without commit-level file data, flag new Round 2+ threads that aren't explicitly marked bug/security/P1 regression
        const isExplicitRegression =
          cls.label !== null &&
          /^(bug|security|p0|p1|critical|blocking|blocker|important|regression)/i.test(cls.label);
        if (!isExplicitRegression) {
          isScopeCreep = true;
        }
      }
    }

    const replyCount = thread.comments.length;
    const isPingPongThread = !thread.isResolved && replyCount >= config.max_thread_replies;

    return {
      thread,
      severity: cls.severity,
      label: cls.label,
      reason: cls.reason,
      originRound,
      isBotOrigin: cls.isBotOrigin,
      suppressedByAiCap: cls.suppressedByAiCap,
      isDeferred: cls.isDeferred,
      isLockedContractItem,
      isScopeCreep,
      isPingPongThread,
      replyCount,
      summary: cls.summary,
      url: root?.url,
    };
  });

  const unresolvedBlocking = classifiedThreads.filter(
    (t) => t.severity === "blocking" && !t.thread.isResolved,
  );
  const resolvedBlocking = classifiedThreads.filter(
    (t) => t.severity === "blocking" && t.thread.isResolved,
  );
  const unresolvedNonBlocking = classifiedThreads.filter(
    (t) => t.severity === "non_blocking" && !t.thread.isResolved && !t.isDeferred,
  );
  const deferredThreads = classifiedThreads.filter((t) => t.isDeferred);
  const lockedContractItems = classifiedThreads.filter((t) => t.isLockedContractItem);
  const scopeCreepThreads = classifiedThreads.filter((t) => t.isScopeCreep);
  const pingPongThreads = classifiedThreads.filter((t) => t.isPingPongThread);
  const aiSuppressedThreads = classifiedThreads.filter((t) => t.suppressedByAiCap);

  // Evaluate Circuit Breaker
  const cbReasons: string[] = [];
  if (currentRound > config.max_rounds && unresolvedBlocking.length > 0) {
    cbReasons.push(
      `Exceeded max review rounds (${currentRound} / ${config.max_rounds}) with ${unresolvedBlocking.length} unresolved blocking item(s)`,
    );
  }
  if (pingPongThreads.length > 0) {
    cbReasons.push(
      `${pingPongThreads.length} unresolved thread(s) bounced ${config.max_thread_replies}+ replies`,
    );
  }

  // Check if `/sync-resolved` was posted AFTER the latest round start / latest ping-pong comment
  const syncRes = findLatestSyncResolution(pr);
  const latestTriggerMs = Math.max(
    milestones.length > 0 ? toMs(milestones[milestones.length - 1]!.startedAt) : 0,
    ...pingPongThreads.map((t) => {
      const last = t.thread.comments[t.thread.comments.length - 1];
      return last ? toMs(last.createdAt) : 0;
    }),
  );

  const clearedBySync = Boolean(cbReasons.length > 0 && syncRes && syncRes.ms >= latestTriggerMs);

  const circuitBreaker: CircuitBreakerState = {
    tripped: cbReasons.length > 0 && !clearedBySync,
    clearedBySync,
    syncClearedAt: clearedBySync ? syncRes?.at : undefined,
    syncNote: clearedBySync ? syncRes?.note : undefined,
    reasons: cbReasons,
  };

  // Compute Attention Set
  const attention = computeAttentionState(pr, milestones, unresolvedBlocking, config);

  // Compute Gate Verdict
  const blockingClear = unresolvedBlocking.length === 0;
  const breakerBlocksGate = config.gate.fail_on_circuit_breaker && circuitBreaker.tripped;
  const gatePassed = blockingClear && !breakerBlocksGate;

  const roundLabel = currentRound === 0 ? "Round 0 (Pending)" : `Round ${currentRound}/${config.max_rounds}`;
  const gate: GateVerdict = {
    passed: gatePassed,
    checkName: config.gate.check_name,
    title: gatePassed
      ? unresolvedNonBlocking.length > 0 || deferredThreads.length > 0
        ? `0 blocking left (${[
            unresolvedNonBlocking.length > 0
              ? `${unresolvedNonBlocking.length} non-blocking ${unresolvedNonBlocking.length === 1 ? "nit" : "nits"} ignored`
              : "",
            deferredThreads.length > 0 ? `${deferredThreads.length} deferred` : "",
          ]
            .filter(Boolean)
            .join(", ")}) · ${roundLabel}`
        : `Ready to converge · ${roundLabel}`
      : breakerBlocksGate && blockingClear
        ? `Circuit breaker tripped · Sync needed (${roundLabel})`
        : `${unresolvedBlocking.length} blocking item(s) left · ${roundLabel}`,
    summary: gatePassed
      ? "All blocking review items are resolved. Non-blocking suggestions and nits do not block merging."
      : `Resolve the remaining ${unresolvedBlocking.length} blocking item(s) — or reply \`/defer\` / \`/non-blocking\` on items that can move to a follow-up issue.`,
  };

  return {
    prNumber: pr.number,
    prTitle: pr.title,
    prUrl: pr.url,
    authorLogin: pr.authorLogin,
    currentRound,
    maxRounds: config.max_rounds,
    milestones,
    attention,
    classifiedThreads,
    unresolvedBlocking,
    resolvedBlocking,
    unresolvedNonBlocking,
    lockedContractItems,
    scopeCreepThreads,
    pingPongThreads,
    aiSuppressedThreads,
    circuitBreaker,
    gate,
  };
}
