import type {
  AttentionState,
  ClassifiedThread,
  PullRequestSnapshot,
  RoundMilestone,
  TruceConfig,
} from "./types.js";
import { isBotAccount, isKnownBot } from "./classifier.js";
import { isBotReviewFailureNotice } from "./ai-adapters.js";

function toMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

interface TimelineFeedbackEvent {
  id: string;
  at: string;
  ms: number;
  authorLogin: string;
  commitOid?: string;
}

function buildPushTimestamps(pr: PullRequestSnapshot): Array<{ at: string; ms: number }> {
  const entries: Array<{ at: string; ms: number }> = [];
  for (const c of pr.commits) {
    const at = c.pushedAt ?? c.committedAt;
    entries.push({ at, ms: toMs(at) });
  }
  for (const at of pr.pushEvents ?? []) {
    entries.push({ at, ms: toMs(at) });
  }
  entries.sort((a, b) => a.ms - b.ms);
  return entries;
}

/**
 * Computes human review rounds from the PR's chronological timeline.
 *
 * A review round starts when a non-author human reviewer submits feedback.
 * Bot reviews/threads are excluded from inflating human review rounds.
 * A NEW round begins after a push/force-push occurs between rounds OR when a reviewer
 * submits feedback against a different commit OID than the previous round (protecting
 * round counts against rebase + force-push).
 */
/**
 * True when no human reviewer is involved: nobody else is requested, and nobody but the author
 * (and bots) has reviewed or commented on a thread. Typical for a solo repo with an AI reviewer,
 * where the AI's reviews are the review rounds and nobody else will ever "sign off".
 */
/** Requested reviewers other than the author, without AI bots (Copilot can be a requested reviewer). */
export function humanRequestedReviewers(pr: PullRequestSnapshot, config: TruceConfig): string[] {
  const authorLower = pr.authorLogin.toLowerCase();
  return pr.requestedReviewers.filter(
    (r) => r.toLowerCase() !== authorLower && !isBotAccount(r, false) && !isKnownBot(r, false, config),
  );
}

export function isSoloReviewPr(pr: PullRequestSnapshot, config: TruceConfig): boolean {
  const authorLower = pr.authorLogin.toLowerCase();
  const isHuman = (login: string, isBot: boolean) =>
    login.toLowerCase() !== authorLower &&
    !isBotAccount(login, isBot) &&
    !isKnownBot(login, isBot, config);
  if (humanRequestedReviewers(pr, config).length > 0) return false;
  if (pr.reviews.some((r) => isHuman(r.authorLogin, r.authorIsBot))) return false;
  return !pr.threads.some((t) => t.comments.some((c) => isHuman(c.authorLogin, c.authorIsBot)));
}

export function computeRoundMilestones(
  pr: PullRequestSnapshot,
  config: TruceConfig,
): RoundMilestone[] {
  const authorLower = pr.authorLogin.toLowerCase();
  // Rounds normally come from human reviews only (AI bots re-comment on every push). In a solo PR
  // the known AI reviewers are the only reviewers, so their reviews define the rounds instead.
  const fromAiReviewers = isSoloReviewPr(pr, config);
  const countsAsReviewer = (login: string, isBot: boolean) =>
    fromAiReviewers
      ? isKnownBot(login, isBot, config)
      : !isBotAccount(login, isBot) && !isKnownBot(login, isBot, config);

  const feedbackEvents: TimelineFeedbackEvent[] = [];

  for (const review of pr.reviews) {
    if (review.authorLogin.toLowerCase() === authorLower) continue;
    if (review.state === "PENDING" || review.state === "DISMISSED") continue;
    if (!countsAsReviewer(review.authorLogin, review.authorIsBot)) {
      continue;
    }
    // A bot review that only says it could not review (e.g. Copilot out of quota) is not a round.
    if (
      fromAiReviewers &&
      isBotReviewFailureNotice(review.body) &&
      !pr.threads.some((t) => t.comments.some((c) => c.reviewId === review.id))
    ) {
      continue;
    }
    feedbackEvents.push({
      id: review.id,
      at: review.submittedAt,
      ms: toMs(review.submittedAt),
      authorLogin: review.authorLogin,
      commitOid: review.commitOid,
    });
  }

  // Also include inline human thread root comments (in case a review didn't show up in reviews list)
  for (const thread of pr.threads) {
    const root = thread.comments[0];
    if (!root) continue;
    if (root.authorLogin.toLowerCase() === authorLower) continue;
    if (!countsAsReviewer(root.authorLogin, root.authorIsBot)) {
      continue;
    }
    const ms = toMs(root.createdAt);
    // Deduplicate against review submitted within 10s by same author
    const nearExisting = feedbackEvents.some(
      (ev) =>
        ev.authorLogin.toLowerCase() === root.authorLogin.toLowerCase() &&
        Math.abs(ev.ms - ms) <= 10_000,
    );
    if (!nearExisting) {
      feedbackEvents.push({
        id: root.id,
        at: root.createdAt,
        ms,
        authorLogin: root.authorLogin,
      });
    }
  }

  feedbackEvents.sort((a, b) => a.ms - b.ms);

  const pushes = buildPushTimestamps(pr);

  const milestones: RoundMilestone[] = [];
  let lastRoundStartedMs = -1;
  let lastPushAfterRoundMs = -1;
  let lastRoundCommitOid: string | undefined;

  for (const fb of feedbackEvents) {
    if (milestones.length === 0) {
      milestones.push({
        round: 1,
        startedAt: fb.at,
        triggerReviewId: fb.id,
        reviewerLogin: fb.authorLogin,
      });
      lastRoundStartedMs = fb.ms;
      lastRoundCommitOid = fb.commitOid;
      continue;
    }

    // Check if the author pushed/force-pushed strictly after the previous round and before this feedback
    const pushBetween = pushes.find((p) => p.ms > lastRoundStartedMs && p.ms < fb.ms);
    const hasDistinctPush = Boolean(pushBetween && pushBetween.ms > lastPushAfterRoundMs);
    const hasDistinctCommitOid = Boolean(
      lastRoundCommitOid && fb.commitOid && fb.commitOid !== lastRoundCommitOid,
    );

    if (hasDistinctPush || hasDistinctCommitOid) {
      const prev = milestones[milestones.length - 1];
      if (prev && !prev.authorPushAfterAt && pushBetween) {
        prev.authorPushAfterAt = pushBetween.at;
      }
      if (pushBetween) {
        lastPushAfterRoundMs = pushBetween.ms;
      }
      milestones.push({
        round: milestones.length + 1,
        startedAt: fb.at,
        triggerReviewId: fb.id,
        reviewerLogin: fb.authorLogin,
      });
      lastRoundStartedMs = fb.ms;
      if (fb.commitOid) {
        lastRoundCommitOid = fb.commitOid;
      }
    } else if (!lastRoundCommitOid && fb.commitOid) {
      lastRoundCommitOid = fb.commitOid;
    }
  }

  // Record if the author already pushed commits after the latest round's feedback (awaiting re-review)
  if (milestones.length > 0) {
    const last = milestones[milestones.length - 1]!;
    const lastMs = toMs(last.startedAt);
    const laterPush = pushes.find((p) => p.ms > lastMs);
    if (laterPush) {
      last.authorPushAfterAt = laterPush.at;
    }
  }

  return milestones;
}

/**
 * Assigns a thread to the review round in which its first comment was created.
 */
export function resolveThreadOriginRound(
  createdAt: string,
  milestones: RoundMilestone[],
): number {
  if (milestones.length === 0) return 1;
  const threadMs = toMs(createdAt);

  let assigned = 1;
  for (const m of milestones) {
    // Allow 10s tolerance for comments created as part of a review batch
    if (threadMs + 10_000 >= toMs(m.startedAt)) {
      assigned = m.round;
    } else {
      break;
    }
  }
  return assigned;
}

/**
 * Computes Gerrit/Critique-style Attention Set: who owns the next move on this PR.
 */
export function computeAttentionState(
  pr: PullRequestSnapshot,
  milestones: RoundMilestone[],
  unresolvedBlocking: ClassifiedThread[],
  config: TruceConfig,
  unresolvedNeedsTriage: ClassifiedThread[] = [],
  bodyOnlyChangeRequestsCount = 0,
): AttentionState {
  if (pr.isDraft) {
    return {
      waitingOn: "draft",
      actors: [pr.authorLogin],
      reason: "PR is in draft mode",
    };
  }

  const authorLower = pr.authorLogin.toLowerCase();

  // Solo PR (no human reviewer involved): never wait on a reviewer who does not exist. The author
  // owns every next step, and with nothing blocking the PR is ready.
  if (isSoloReviewPr(pr, config)) {
    const mustFix = unresolvedBlocking.length + bodyOnlyChangeRequestsCount;
    if (mustFix > 0) {
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        reason: `${mustFix} must-fix item(s) from AI review`,
      };
    }
    if (unresolvedNeedsTriage.length > 0) {
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        reason: `${unresolvedNeedsTriage.length} AI comment(s) to confirm — fix them, or reply /non-blocking`,
      };
    }
    return {
      waitingOn: "ready",
      actors: [pr.authorLogin],
      reason:
        milestones.length > 0
          ? "Nothing blocking left from AI review; no human reviewer requested"
          : "No reviewer requested and nothing blocking",
    };
  }

  // Track latest decisive review state (APPROVED / CHANGES_REQUESTED) per human reviewer
  // separately from general participation so COMMENTED thread replies never overwrite an approval
  // or a request-changes verdict.
  const latestDecisionByReviewer = new Map<string, { state: "APPROVED" | "CHANGES_REQUESTED"; at: number }>();
  const humanReviewersSet = new Set<string>();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (
      isBotAccount(r.authorLogin, r.authorIsBot) ||
      isKnownBot(r.authorLogin, r.authorIsBot, config)
    ) {
      continue;
    }
    if (r.state === "PENDING" || r.state === "DISMISSED") continue;
    humanReviewersSet.add(r.authorLogin);

    if (r.state === "APPROVED" || r.state === "CHANGES_REQUESTED") {
      const ms = toMs(r.submittedAt);
      const reviewerKey = r.authorLogin.toLowerCase();
      const prev = latestDecisionByReviewer.get(reviewerKey);
      if (!prev || ms >= prev.at) {
        latestDecisionByReviewer.set(reviewerKey, { state: r.state, at: ms });
      }
    }
  }

  const humanReviewers = Array.from(humanReviewersSet);
  const requestedReviewers = humanRequestedReviewers(pr, config);
  const pendingRequestedReviewers = requestedReviewers.filter(
    (r) => latestDecisionByReviewer.get(r.toLowerCase())?.state !== "APPROVED",
  );
  const loginByLower = new Map(humanReviewers.map((r) => [r.toLowerCase(), r]));

  // Who re-reviews: whoever asked for the changes comes first, then whoever left the open must-fix
  // threads, then reviewers still waiting to be heard from.
  const changeRequesters = Array.from(latestDecisionByReviewer.entries())
    .filter(([, d]) => d.state === "CHANGES_REQUESTED")
    .map(([key]) => loginByLower.get(key) ?? key);
  const blockingThreadOwners = unresolvedBlocking
    .map((ct) => ct.thread.comments[0])
    .filter(
      (c): c is NonNullable<typeof c> =>
        Boolean(c) &&
        c!.authorLogin.toLowerCase() !== authorLower &&
        !isBotAccount(c!.authorLogin, c!.authorIsBot) &&
        !isKnownBot(c!.authorLogin, c!.authorIsBot, config),
    )
    .map((c) => c.authorLogin);
  const uniqueLogins = (logins: string[]) => {
    const seen = new Set<string>();
    return logins.filter((l) => !seen.has(l.toLowerCase()) && Boolean(seen.add(l.toLowerCase())));
  };
  const accountable = uniqueLogins([...changeRequesters, ...blockingThreadOwners]);
  const candidateReviewers =
    accountable.length > 0
      ? accountable
      : pendingRequestedReviewers.length > 0
        ? pendingRequestedReviewers
        : requestedReviewers.length > 0
          ? requestedReviewers
          : humanReviewers.length > 0
            ? humanReviewers
            : [];

  const approvalCount = Array.from(latestDecisionByReviewer.values()).filter(
    (r) => r.state === "APPROVED",
  ).length;
  const hasEnoughApprovals = approvalCount >= config.required_approvals;
  const hasActiveRequestChanges = changeRequesters.length > 0;

  // Ready to merge once enough reviewers approved, with no unresolved blocking or triage threads and
  // no active REQUEST_CHANGES. Requested reviewers who never reviewed don't hold it up (teams often
  // request two people and merge on one approval); they are named as optional.
  if (
    hasEnoughApprovals &&
    unresolvedBlocking.length === 0 &&
    unresolvedNeedsTriage.length === 0 &&
    !hasActiveRequestChanges
  ) {
    const optional = pendingRequestedReviewers.map((r) => `\`@${r}\``).join(", ");
    return {
      waitingOn: "ready",
      actors: [pr.authorLogin],
      reason: optional
        ? `Approved with 0 blocking items remaining (also requested, optional: ${optional})`
        : "Approved with 0 blocking items remaining",
    };
  }

  // No human reviews yet -> check if bot reviews already surfaced blocking/triage items
  if (milestones.length === 0) {
    if (unresolvedBlocking.length > 0) {
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        nextActors: candidateReviewers,
        reason: `${unresolvedBlocking.length} must-fix item(s) waiting on author (before initial human review)`,
      };
    }
    if (unresolvedNeedsTriage.length > 0) {
      const authorRepliedLastOnTriage = unresolvedNeedsTriage.every((ct) => {
        const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
        return lastComment?.authorLogin.toLowerCase() === authorLower;
      });
      if (authorRepliedLastOnTriage) {
        return {
          waitingOn: "reviewer",
          actors: candidateReviewers,
          reason: "Author replied on unconfirmed thread(s); awaiting reviewer confirmation",
        };
      }
      return {
        waitingOn: "author",
        actors: [pr.authorLogin],
        nextActors: candidateReviewers,
        reason: `${unresolvedNeedsTriage.length} unconfirmed thread(s) need response or classification`,
      };
    }
    return {
      waitingOn: "reviewer",
      actors: candidateReviewers,
      reason:
        candidateReviewers.length > 0
          ? "Waiting for initial review"
          : "No reviewer assigned yet",
    };
  }

  const lastMilestone = milestones[milestones.length - 1]!;
  const lastFeedbackMs = toMs(lastMilestone.startedAt);
  const latestCommitMs = Math.max(
    pr.commits.reduce((max, c) => Math.max(max, toMs(c.pushedAt ?? c.committedAt)), 0),
    (pr.pushEvents ?? []).reduce((max, at) => Math.max(max, toMs(at)), 0),
  );
  const actionable = [...unresolvedBlocking, ...unresolvedNeedsTriage];

  // If author pushed commits after the last review AND either actionable items are cleared
  // or the author replied last on every unresolved actionable thread -> ball is back with reviewer
  const authorRepliedLastOnAllActionable = actionable.every((ct) => {
    const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
    return lastComment?.authorLogin.toLowerCase() === authorLower;
  });

  if (
    latestCommitMs > lastFeedbackMs &&
    (actionable.length === 0 || authorRepliedLastOnAllActionable)
  ) {
    return {
      waitingOn: "reviewer",
      actors: candidateReviewers,
      reason: `Author pushed updates after Round ${lastMilestone.round}; awaiting re-review`,
    };
  }

  const totalBlockingCount = unresolvedBlocking.length + bodyOnlyChangeRequestsCount;
  if (totalBlockingCount > 0 || hasActiveRequestChanges) {
    return {
      waitingOn: "author",
      actors: [pr.authorLogin],
      nextActors: candidateReviewers,
      reason:
        totalBlockingCount > 0
          ? `${totalBlockingCount} must-fix item(s) waiting on author`
          : "Changes requested by reviewer",
    };
  }

  if (unresolvedNeedsTriage.length > 0) {
    const authorRepliedLastOnTriage = unresolvedNeedsTriage.every((ct) => {
      const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
      return lastComment?.authorLogin.toLowerCase() === authorLower;
    });
    if (authorRepliedLastOnTriage) {
      return {
        waitingOn: "reviewer",
        actors: candidateReviewers,
        reason: "Author replied on unconfirmed thread(s); awaiting reviewer confirmation",
      };
    }
    return {
      waitingOn: "author",
      actors: [pr.authorLogin],
      nextActors: candidateReviewers,
      reason: `${unresolvedNeedsTriage.length} unconfirmed thread(s) need response or classification`,
    };
  }

  return {
    waitingOn: "reviewer",
    actors: candidateReviewers,
    reason:
      config.required_approvals > 1
        ? `Waiting on reviewer sign-off (${approvalCount}/${config.required_approvals} approvals)`
        : "Waiting on reviewer sign-off",
  };
}
