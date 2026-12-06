import type {
  CircuitBreakerState,
  ClassifiedThread,
  ConvergenceState,
  GateVerdict,
  PullRequestSnapshot,
  ReviewSnapshot,
  SnapshotCompleteness,
  TruceConfig,
} from "./types.js";
import {
  classifyThread,
  DEFER_ERROR_MARKER,
  isAiSuggestionLabel,
  isBotAccount,
  isKnownBot,
  stripQuotedAndFenced,
} from "./classifier.js";
import {
  computeAttentionState,
  computeRoundMilestones,
  isSoloReviewPr,
  resolveThreadOriginRound,
} from "./rounds.js";
import { isCopilotReviewer } from "./ai-adapters.js";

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

/** Latest APPROVED / CHANGES_REQUESTED review per non-author human reviewer (keyed by lowercase login). */
function latestHumanDecisions(
  pr: PullRequestSnapshot,
  config: TruceConfig,
): Map<string, { review: ReviewSnapshot; at: number }> {
  const authorLower = pr.authorLogin.toLowerCase();
  const latest = new Map<string, { review: ReviewSnapshot; at: number }>();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (isBotAccount(r.authorLogin, r.authorIsBot) || isKnownBot(r.authorLogin, r.authorIsBot, config)) {
      continue;
    }
    if (r.state !== "APPROVED" && r.state !== "CHANGES_REQUESTED") continue;
    const ms = toMs(r.submittedAt);
    const key = r.authorLogin.toLowerCase();
    const prev = latest.get(key);
    if (!prev || ms >= prev.at) latest.set(key, { review: r, at: ms });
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
  const soloReview = isSoloReviewPr(pr, config);
  const currentRound = milestones.length;
  const completeness: SnapshotCompleteness = pr.completeness ?? {
    complete: true,
    truncatedSections: [],
  };
  const checkedAt = pr.fetchedAt ?? new Date().toISOString();

  const authorLower = pr.authorLogin.toLowerCase();
  const latestDecisiveReviewByReviewer = latestHumanDecisions(pr, config);

  // Classify every review thread
  const classifiedThreads: ClassifiedThread[] = pr.threads.map((rawThread) => {
    const root = rawThread.comments[0];
    const originRound = root
      ? resolveThreadOriginRound(root.createdAt, milestones)
      : Math.max(1, currentRound);

    const cls = classifyThread(rawThread, originRound, config, pr.authorLogin, options);

    // Many teams approve instead of clicking "Resolve conversation". A human reviewer's thread counts
    // as settled once that same reviewer approves after their own last comment in it.
    let resolvedByApproval: string | undefined;
    if (root && !rawThread.isResolved && !cls.isDeferred && cls.severity !== "non_blocking") {
      const reviewerLower = root.authorLogin.toLowerCase();
      const decision = latestDecisiveReviewByReviewer.get(reviewerLower);
      if (
        reviewerLower !== authorLower &&
        !isBotAccount(root.authorLogin, root.authorIsBot) &&
        decision?.review.state === "APPROVED"
      ) {
        const reviewerLastCommentMs = Math.max(
          ...rawThread.comments
            .filter((c) => c.authorLogin.toLowerCase() === reviewerLower)
            .map((c) => toMs(c.createdAt)),
        );
        // Strictly later, and not submitted with the approval itself ("approve, but fix this first").
        const postedWithApproval = rawThread.comments.some((c) => c.reviewId && c.reviewId === decision.review.id);
        if (decision.at > reviewerLastCommentMs && !postedWithApproval) {
          resolvedByApproval = decision.review.authorLogin;
        }
      }
    }
    const thread = resolvedByApproval ? { ...rawThread, isResolved: true } : rawThread;
    const isPostRoundOne = originRound > config.lock_contract_round;
    const isLockedContractItem =
      cls.severity === "blocking" && originRound <= config.lock_contract_round;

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
      isPingPongThread,
      replyCount,
      humanReplyCount: humanReplies,
      summary: cls.summary,
      url: root?.url,
      resolvedByApproval,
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
  const unresolvedNonBlockingAll = classifiedThreads.filter(
    (t) => t.severity === "non_blocking" && !t.thread.isResolved && !t.isDeferred,
  );
  const unresolvedAiSuggestions = unresolvedNonBlockingAll.filter((t) => isAiSuggestionLabel(t.label));
  const unresolvedNonBlocking = unresolvedNonBlockingAll.filter((t) => !isAiSuggestionLabel(t.label));
  const deferredThreads = classifiedThreads.filter((t) => t.isDeferred);
  const postRoundOneThreads = classifiedThreads.filter((t) => t.isPostRoundOne);
  const lockedContractItems = classifiedThreads.filter((t) => t.isLockedContractItem);
  const pingPongThreads = classifiedThreads.filter((t) => t.isPingPongThread);
  const aiSuppressedThreads = classifiedThreads.filter((t) => t.suppressedByAiCap);

  // Evaluate Circuit Breaker (optional, disabled by default)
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

  // Track active CHANGES_REQUESTED reviews (including body-only reviews with no inline threads)
  const activeChangeRequests: ReviewSnapshot[] = [];
  for (const entry of latestDecisiveReviewByReviewer.values()) {
    if (entry.review.state === "CHANGES_REQUESTED") {
      activeChangeRequests.push(entry.review);
    }
  }

  // A CHANGES_REQUESTED review body is itself a must-fix item unless the same review also opened at
  // least one blocking inline thread (then those threads carry the request, and counting the body
  // too would double-count it). A review whose inline threads are all nits or awaiting confirmation
  // must not let its body be dropped: that would pass the gate while changes are still requested.
  const blockingThreadIds = new Set(
    classifiedThreads
      .filter((ct) => ct.severity === "blocking" || ct.isDeferred)
      .map((ct) => ct.thread.id),
  );
  const bodyOnlyChangeRequests = activeChangeRequests.filter((rev) => {
    if (rev.body.trim().length === 0) return false;
    const revAuthorLower = rev.authorLogin.toLowerCase();
    const revMs = toMs(rev.submittedAt);
    const coveredByBlockingThread = pr.threads.some((t) => {
      const root = t.comments[0];
      if (!root || !blockingThreadIds.has(t.id)) return false;
      if (root.reviewId) return root.reviewId === rev.id;
      // Older snapshots without review ids: fall back to same author, created at or before submit.
      return (
        root.authorLogin.toLowerCase() === revAuthorLower &&
        toMs(root.createdAt) <= revMs + 60_000 &&
        revMs - toMs(root.createdAt) <= 24 * 60 * 60_000
      );
    });
    return !coveredByBlockingThread;
  });

  // Compute Attention Set
  const attention = computeAttentionState(
    pr,
    milestones,
    unresolvedBlocking,
    config,
    unresolvedNeedsTriage,
    bodyOnlyChangeRequests.length,
  );

  // Compute Unified Status Headline & Gate Verdict from one single source of truth
  const blockingCount = unresolvedBlocking.length + bodyOnlyChangeRequests.length;
  const blockingClear = blockingCount === 0;
  const triageBlocksGate =
    config.gate.fail_on_needs_triage && unresolvedNeedsTriage.length > 0;
  const breakerBlocksGate =
    config.circuit_breaker.enabled && config.gate.fail_on_circuit_breaker && circuitBreaker.tripped;
  const gatePassed =
    completeness.complete && blockingClear && !triageBlocksGate && !breakerBlocksGate;

  const roundLabel =
    currentRound === 0 ? "Waiting for initial review" : `Round ${currentRound}/${config.max_rounds}`;
  const roundPrefix = currentRound === 0 ? "" : `Round ${currentRound}/${config.max_rounds} · `;

  const notes: string[] = [];
  if (unresolvedNeedsTriage.length > 0) {
    notes.push(`${unresolvedNeedsTriage.length} awaiting confirmation`);
  }
  if (unresolvedNonBlocking.length > 0) {
    notes.push(
      `${unresolvedNonBlocking.length} non-blocking ${unresolvedNonBlocking.length === 1 ? "nit" : "nits"} ignored`,
    );
  }
  if (unresolvedAiSuggestions.length > 0) {
    notes.push(
      `${unresolvedAiSuggestions.length} AI ${unresolvedAiSuggestions.length === 1 ? "suggestion" : "suggestions"} folded`,
    );
  }
  if (deferredThreads.length > 0) {
    notes.push(`${deferredThreads.length} deferred`);
  }

  let statusHeadline: string;
  let gateTitle: string;
  let gateSummary: string;

  if (pr.isDraft && !completeness.complete) {
    // The gate fails on incomplete data even for drafts, so the title must say why.
    statusHeadline = "### PR Truce · Draft · Incomplete data";
    gateTitle = `Incomplete PR data (${completeness.truncatedSections.join(", ")}) · Draft — comment /truce to retry`;
    gateSummary =
      "PR is in draft mode, and PR Truce could not fetch the full review history because one or more GitHub API sections were truncated. Comment `/truce` to retry before relying on this gate.";
  } else if (pr.isDraft) {
    statusHeadline = "### PR Truce · Draft";
    gateTitle = blockingClear ? "Draft PR" : `${blockingCount} blocking item(s) left · Draft`;
    gateSummary = blockingClear
      ? "PR is in draft mode."
      : `PR is in draft mode with ${blockingCount} blocking item(s) remaining.`;
  } else if (!completeness.complete) {
    statusHeadline = "### PR Truce · Incomplete data";
    gateTitle = `Incomplete PR data (${completeness.truncatedSections.join(", ")}) — comment /truce to retry`;
    gateSummary =
      "PR Truce could not fetch the full review history because one or more GitHub API sections were truncated. Comment `/truce` to retry before relying on this gate.";
  } else if (!blockingClear) {
    statusHeadline =
      config.circuit_breaker.enabled && circuitBreaker.tripped
        ? `### PR Truce · ${roundPrefix}Sync recommended`
        : `### PR Truce · ${roundPrefix}${blockingCount} blocking left`;
    const extra =
      unresolvedNeedsTriage.length > 0 ? ` · ${unresolvedNeedsTriage.length} to confirm` : "";
    const gateRoundSuffix = currentRound === 0 ? "Pre-review" : roundLabel;
    gateTitle = `${blockingCount} blocking item(s) left${extra} · ${gateRoundSuffix}`;
    gateSummary =
      bodyOnlyChangeRequests.length > 0 && unresolvedBlocking.length === 0
        ? "Address the reviewer's requested changes and request re-review."
        : `Resolve the remaining ${blockingCount} blocking item(s) — or reply \`/defer\` / \`/non-blocking\` where appropriate.`;
  } else if (config.circuit_breaker.enabled && circuitBreaker.tripped) {
    statusHeadline = `### PR Truce · ${roundPrefix}Sync recommended`;
    if (breakerBlocksGate) {
      gateTitle = `Circuit breaker tripped · Sync needed (${roundLabel})`;
      gateSummary =
        "Sync alignment is required to clear the circuit breaker (`fail_on_circuit_breaker` is enabled).";
    } else {
      gateTitle =
        notes.length > 0
          ? `0 blocking left (${notes.join(", ")}) · ${roundLabel}`
          : `Sync recommended · ${roundLabel}`;
      gateSummary =
        "No blocking items remain, though the optional review circuit breaker tripped; post `/sync-resolved` after aligning.";
    }
  } else if (unresolvedNeedsTriage.length > 0) {
    statusHeadline = `### PR Truce · ${roundPrefix}${unresolvedNeedsTriage.length} to confirm`;
    const gateRoundSuffix = currentRound === 0 ? "Pre-review" : roundLabel;
    if (triageBlocksGate) {
      gateTitle = `${unresolvedNeedsTriage.length} thread(s) awaiting confirmation · ${gateRoundSuffix}`;
      gateSummary = `Confirm the remaining ${unresolvedNeedsTriage.length} unlabeled thread(s) with \`/blocking\` or \`/non-blocking\` (\`fail_on_needs_triage\` is enabled).`;
    } else {
      gateTitle = `0 blocking left (${notes.join(", ")}) · ${gateRoundSuffix}`;
      gateSummary = `No confirmed blocking items remain, though ${unresolvedNeedsTriage.length} unlabeled thread(s) still await confirmation.`;
    }
  } else if (currentRound === 0 && soloReview) {
    statusHeadline = "### PR Truce · No reviews yet";
    gateTitle = "No reviews yet · nothing blocking";
    gateSummary =
      "No reviewer is requested and no AI reviewer has commented yet; nothing blocks merging.";
  } else if (currentRound === 0) {
    statusHeadline = "### PR Truce · Waiting for initial review";
    gateTitle = "Waiting for initial review";
    gateSummary =
      pr.reviews.length > 0 || pr.threads.length > 0
        ? "Waiting for initial human review (automated bot feedback only so far)."
        : "No human or bot review has been submitted yet.";
  } else if (attention.waitingOn === "ready") {
    statusHeadline = `### PR Truce · Round ${currentRound}/${config.max_rounds} · Ready to merge`;
    gateTitle =
      notes.length > 0
        ? `0 blocking left (${notes.join(", ")}) · ${roundLabel}`
        : `Ready to converge · ${roundLabel}`;
    gateSummary =
      "All blocking review items are resolved. Non-blocking suggestions and nits do not block merging.";
  } else if (attention.waitingOn === "author") {
    statusHeadline = `### PR Truce · Round ${currentRound}/${config.max_rounds} · Changes requested`;
    gateTitle = `0 blocking threads left (changes requested) · ${roundLabel}`;
    gateSummary =
      "No open blocking threads remain, but a reviewer still has an active request for changes.";
  } else {
    statusHeadline = `### PR Truce · Round ${currentRound}/${config.max_rounds} · Waiting on reviewer`;
    gateTitle =
      notes.length > 0
        ? `0 blocking left (${notes.join(", ")}) · ${roundLabel}`
        : `0 blocking left · Waiting on reviewer · ${roundLabel}`;
    gateSummary = "All blocking review items are resolved; waiting on reviewer sign-off.";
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
    unresolvedAiSuggestions,
    deferredThreads,
    postRoundOneThreads,
    lockedContractItems,
    pingPongThreads,
    aiSuppressedThreads,
    activeChangeRequests,
    bodyOnlyChangeRequests,
    soloReview,
    copilotReviewPending: pr.requestedReviewers.some(isCopilotReviewer),
    statusHeadline,
    circuitBreaker,
    gate,
  };
}
