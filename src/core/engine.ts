import type {
  CircuitBreakerState,
  ClassifiedThread,
  ConvergenceState,
  GateVerdict,
  PullRequestSnapshot,
  SnapshotCompleteness,
  TruceConfig,
} from "./types.js";
import {
  classifyThread,
  DEFER_ERROR_MARKER,
  isBotAccount,
  isKnownBot,
  stripQuotedAndFenced,
} from "./classifier.js";
import {
  computeAttentionState,
  computeRoundMilestones,
  resolveThreadOriginRound,
} from "./rounds.js";

const SYNC_RESOLVED_RE = /(?:^|\r?\n)\s*\/sync-resolved(?:\s+(.*))?/i;
const MAINTAINER_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

function toMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Finds the most recent authorized `/sync-resolved [note]` comment on the PR.
 * PR authors cannot self-clear the circuit breaker; requires a maintainer/collaborator
 * or a non-author human reviewer who participated in the PR's reviews.
 */
function findLatestSyncResolution(
  pr: PullRequestSnapshot,
  config: TruceConfig,
): {
  at: string;
  ms: number;
  note?: string;
} | null {
  const authorLower = pr.authorLogin.toLowerCase();
  const humanReviewers = new Set<string>();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (r.state === "PENDING" || r.state === "DISMISSED") continue;
    if (isBotAccount(r.authorLogin, r.authorIsBot) || isKnownBot(r.authorLogin, r.authorIsBot, config)) {
      continue;
    }
    humanReviewers.add(r.authorLogin.toLowerCase());
  }

  let latest: { at: string; ms: number; note?: string } | null = null;

  for (const comment of pr.issueComments) {
    if (isBotAccount(comment.authorLogin, comment.authorIsBot)) continue;
    const commenterLower = comment.authorLogin.toLowerCase();
    if (commenterLower === authorLower) continue;

    const isMaintainer = Boolean(
      comment.authorAssociation &&
        MAINTAINER_ASSOCIATIONS.has(comment.authorAssociation.toUpperCase()),
    );
    const isReviewer = humanReviewers.has(commenterLower);
    if (!isMaintainer && !isReviewer) continue;

    const match = stripQuotedAndFenced(comment.body).match(SYNC_RESOLVED_RE);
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
  options: { trustedActorLogin?: string } = {},
): ConvergenceState {
  const milestones = computeRoundMilestones(pr, config);
  const currentRound = milestones.length;
  const completeness: SnapshotCompleteness = pr.completeness ?? {
    complete: true,
    truncatedSections: [],
  };
  const checkedAt = pr.fetchedAt ?? new Date().toISOString();

  // Determine which files were modified AFTER lock_contract_round started (only used when commit-level changedFiles exist)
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

    const cls = classifyThread(thread, originRound, config, pr.authorLogin, options);
    const isPostRoundOne = originRound > config.lock_contract_round;
    const isLockedContractItem =
      cls.severity === "blocking" && originRound <= config.lock_contract_round;

    // Only flag untouched-file threads when commit-level changedFiles data is actually present
    const isScopeCreep =
      hasCommitFileData &&
      isPostRoundOne &&
      !thread.isResolved &&
      !cls.isDeferred &&
      !filesModifiedAfterLock.has(thread.path);

    const humanReplies = thread.comments.filter((c) => {
      const body = c.body ?? "";
      return (
        !isBotAccount(c.authorLogin, c.authorIsBot) &&
        !body.includes(DEFER_ERROR_MARKER) &&
        !body.includes("<!-- pr-truce:deferred")
      );
    }).length;
    const replyCount = thread.comments.length;
    const isPingPongThread =
      !thread.isResolved &&
      !cls.isDeferred &&
      cls.severity !== "non_blocking" &&
      humanReplies >= config.max_thread_replies;

    return {
      thread,
      severity: cls.severity,
      label: cls.label,
      reason: cls.reason,
      originRound,
      isBotOrigin: cls.isBotOrigin,
      suppressedByAiCap: cls.suppressedByAiCap,
      isDeferred: cls.isDeferred,
      deferredIssueNumber: cls.deferredIssueNumber,
      deferredIssueUrl: cls.deferredIssueUrl,
      deferPending: cls.deferPending,
      isPostRoundOne,
      isLockedContractItem,
      isScopeCreep,
      isPingPongThread,
      replyCount,
      humanReplyCount: humanReplies,
      summary: cls.summary,
      url: root?.url,
    };
  });

  const unresolvedBlocking = classifiedThreads.filter(
    (t) => t.severity === "blocking" && !t.thread.isResolved,
  );
  const unresolvedNeedsTriage = classifiedThreads.filter(
    (t) => t.severity === "needs_triage" && !t.thread.isResolved && !t.isDeferred,
  );
  const resolvedBlocking = classifiedThreads.filter(
    (t) => t.severity === "blocking" && t.thread.isResolved,
  );
  const resolvedThreads = classifiedThreads.filter((t) => t.thread.isResolved && !t.isDeferred);
  const unresolvedNonBlocking = classifiedThreads.filter(
    (t) => t.severity === "non_blocking" && !t.thread.isResolved && !t.isDeferred,
  );
  const deferredThreads = classifiedThreads.filter((t) => t.isDeferred);
  const postRoundOneThreads = classifiedThreads.filter((t) => t.isPostRoundOne);
  const lockedContractItems = classifiedThreads.filter((t) => t.isLockedContractItem);
  const scopeCreepThreads = classifiedThreads.filter((t) => t.isScopeCreep);
  const pingPongThreads = classifiedThreads.filter((t) => t.isPingPongThread);
  const aiSuppressedThreads = classifiedThreads.filter((t) => t.suppressedByAiCap);

  // Evaluate Circuit Breaker (optional — disabled by default in v0.2)
  let circuitBreaker: CircuitBreakerState = {
    tripped: false,
    clearedBySync: false,
    reasons: [],
  };

  if (config.circuit_breaker.enabled) {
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

    const syncRes = findLatestSyncResolution(pr, config);
    const latestTriggerMs = Math.max(
      milestones.length > 0 ? toMs(milestones[milestones.length - 1]!.startedAt) : 0,
      ...pingPongThreads.map((t) => {
        const last = t.thread.comments[t.thread.comments.length - 1];
        return last ? toMs(last.createdAt) : 0;
      }),
    );

    const clearedBySync = Boolean(cbReasons.length > 0 && syncRes && syncRes.ms >= latestTriggerMs);
    circuitBreaker = {
      tripped: cbReasons.length > 0 && !clearedBySync,
      clearedBySync,
      syncClearedAt: clearedBySync ? syncRes?.at : undefined,
      syncNote: clearedBySync ? syncRes?.note : undefined,
      reasons: cbReasons,
    };
  }

  // Compute Attention Set
  const attention = computeAttentionState(
    pr,
    milestones,
    unresolvedBlocking,
    config,
    unresolvedNeedsTriage,
  );

  // Compute Gate Verdict
  const blockingClear = unresolvedBlocking.length === 0;
  const triageBlocksGate =
    config.gate.fail_on_needs_triage && unresolvedNeedsTriage.length > 0;
  const breakerBlocksGate =
    config.circuit_breaker.enabled && config.gate.fail_on_circuit_breaker && circuitBreaker.tripped;
  const gatePassed =
    completeness.complete && blockingClear && !triageBlocksGate && !breakerBlocksGate;

  const roundLabel =
    currentRound === 0 ? "Waiting for initial review" : `Round ${currentRound}/${config.max_rounds}`;

  let gateTitle: string;
  let gateSummary: string;

  if (!completeness.complete) {
    gateTitle = `Incomplete PR data (${completeness.truncatedSections.join(", ")}) — comment /truce to retry`;
    gateSummary =
      "PR Truce could not fetch the full review history because one or more GitHub API sections were truncated. Comment `/truce` to retry before relying on this gate.";
  } else if (currentRound === 0) {
    gateTitle = "Waiting for initial review";
    gateSummary = "No human or bot review has been submitted yet.";
  } else if (gatePassed) {
    const notes: string[] = [];
    if (unresolvedNeedsTriage.length > 0) {
      notes.push(`${unresolvedNeedsTriage.length} awaiting confirmation`);
    }
    if (unresolvedNonBlocking.length > 0) {
      notes.push(
        `${unresolvedNonBlocking.length} non-blocking ${unresolvedNonBlocking.length === 1 ? "nit" : "nits"} ignored`,
      );
    }
    if (deferredThreads.length > 0) {
      notes.push(`${deferredThreads.length} deferred`);
    }
    gateTitle =
      notes.length > 0
        ? `0 blocking left (${notes.join(", ")}) · ${roundLabel}`
        : `Ready to converge · ${roundLabel}`;
    gateSummary =
      unresolvedNeedsTriage.length > 0
        ? `No confirmed blocking items remain, though ${unresolvedNeedsTriage.length} unlabeled thread(s) still await confirmation.`
        : "All blocking review items are resolved. Non-blocking suggestions and nits do not block merging.";
  } else if (triageBlocksGate && blockingClear && !breakerBlocksGate) {
    gateTitle = `${unresolvedNeedsTriage.length} thread(s) awaiting confirmation · ${roundLabel}`;
    gateSummary = `Confirm the remaining ${unresolvedNeedsTriage.length} unlabeled thread(s) with \`/blocking\` or \`/non-blocking\` (\`fail_on_needs_triage\` is enabled).`;
  } else if (breakerBlocksGate && blockingClear) {
    gateTitle = `Circuit breaker tripped · Sync needed (${roundLabel})`;
    gateSummary = "Sync alignment is required to clear the circuit breaker (`fail_on_circuit_breaker` is enabled).";
  } else {
    const extra =
      unresolvedNeedsTriage.length > 0 ? ` · ${unresolvedNeedsTriage.length} to confirm` : "";
    gateTitle = `${unresolvedBlocking.length} blocking item(s) left${extra} · ${roundLabel}`;
    gateSummary = `Resolve the remaining ${unresolvedBlocking.length} blocking item(s) — or reply \`/defer\` / \`/non-blocking\` where appropriate.`;
  }

  const gate: GateVerdict = {
    passed: gatePassed,
    checkName: config.gate.check_name,
    title: gateTitle,
    summary: gateSummary,
  };

  return {
    prNumber: pr.number,
    prTitle: pr.title,
    prUrl: pr.url,
    authorLogin: pr.authorLogin,
    currentRound,
    maxRounds: config.max_rounds,
    checkedAt,
    completeness,
    milestones,
    attention,
    classifiedThreads,
    unresolvedBlocking,
    unresolvedNeedsTriage,
    resolvedBlocking,
    resolvedThreads,
    unresolvedNonBlocking,
    deferredThreads,
    postRoundOneThreads,
    lockedContractItems,
    scopeCreepThreads,
    pingPongThreads,
    aiSuppressedThreads,
    circuitBreaker,
    gate,
  };
}
