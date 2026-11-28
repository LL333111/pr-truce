import type {
  AttentionState,
  ClassifiedThread,
  PullRequestSnapshot,
  RoundMilestone,
  TruceConfig,
} from "./types.js";
import { isKnownBot } from "./classifier.js";

function toMs(iso: string): number {
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

interface TimelineFeedbackEvent {
  id: string;
  at: string;
  ms: number;
  authorLogin: string;
  isBot: boolean;
  isRequestChanges: boolean;
}

/**
 * Computes review rounds from the PR's chronological timeline.
 *
 * A review round starts when a non-author reviewer submits feedback (a review or review thread).
 * A NEW round begins only after the author pushes at least one commit after the previous round's
 * feedback AND a reviewer responds with new feedback (or another review submission).
 */
export function computeRoundMilestones(
  pr: PullRequestSnapshot,
  config: TruceConfig,
): RoundMilestone[] {
  const authorLower = pr.authorLogin.toLowerCase();

  // Gather substantive reviewer feedback events (reviews + root thread comments from non-authors)
  const feedbackEvents: TimelineFeedbackEvent[] = [];

  for (const review of pr.reviews) {
    if (review.authorLogin.toLowerCase() === authorLower) continue;
    if (review.state === "PENDING" || review.state === "DISMISSED") continue;
    const isBot = isKnownBot(review.authorLogin, review.authorIsBot, config);
    // Ignore pure bot "COMMENTED" summary posts with no inline threads unless changes requested
    if (isBot && review.state === "COMMENTED" && config.ai_bot_policy.enabled) {
      continue;
    }
    feedbackEvents.push({
      id: review.id,
      at: review.submittedAt,
      ms: toMs(review.submittedAt),
      authorLogin: review.authorLogin,
      isBot,
      isRequestChanges: review.state === "CHANGES_REQUESTED",
    });
  }

  // Also include inline thread root comments (in case a review didn't show up in reviews list)
  for (const thread of pr.threads) {
    const root = thread.comments[0];
    if (!root) continue;
    if (root.authorLogin.toLowerCase() === authorLower) continue;
    const isBot = isKnownBot(root.authorLogin, root.authorIsBot, config);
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
        isBot,
        isRequestChanges: root.reviewState === "CHANGES_REQUESTED",
      });
    }
  }

  feedbackEvents.sort((a, b) => a.ms - b.ms);

  const commits = [...pr.commits]
    .map((c) => ({ ...c, ms: toMs(c.committedAt) }))
    .sort((a, b) => a.ms - b.ms);

  const milestones: RoundMilestone[] = [];
  let lastRoundStartedMs = -1;
  let lastPushAfterRoundMs = -1;

  for (const fb of feedbackEvents) {
    if (milestones.length === 0) {
      milestones.push({
        round: 1,
        startedAt: fb.at,
        triggerReviewId: fb.id,
        reviewerLogin: fb.authorLogin,
      });
      lastRoundStartedMs = fb.ms;
      continue;
    }

    // Check if the author pushed any commit strictly after the start of the previous round and before this feedback
    const pushBetween = commits.find((c) => c.ms > lastRoundStartedMs && c.ms < fb.ms);
    if (pushBetween && pushBetween.ms > lastPushAfterRoundMs) {
      const prev = milestones[milestones.length - 1];
      if (prev && !prev.authorPushAfterAt) {
        prev.authorPushAfterAt = pushBetween.committedAt;
      }
      lastPushAfterRoundMs = pushBetween.ms;
      milestones.push({
        round: milestones.length + 1,
        startedAt: fb.at,
        triggerReviewId: fb.id,
        reviewerLogin: fb.authorLogin,
      });
      lastRoundStartedMs = fb.ms;
    }
  }

  // Record if the author already pushed commits after the latest round's feedback (awaiting re-review)
  if (milestones.length > 0) {
    const last = milestones[milestones.length - 1]!;
    const lastMs = toMs(last.startedAt);
    const laterPush = commits.find((c) => c.ms > lastMs);
    if (laterPush) {
      last.authorPushAfterAt = laterPush.committedAt;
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
): AttentionState {
  if (pr.isDraft) {
    return {
      waitingOn: "draft",
      actors: [pr.authorLogin],
      reason: "PR is in draft mode",
    };
  }

  const authorLower = pr.authorLogin.toLowerCase();

  // Check if all blocking items are clear and at least one human reviewer approved
  const latestReviewByReviewer = new Map<string, { state: string; at: number }>();
  for (const r of pr.reviews) {
    if (r.authorLogin.toLowerCase() === authorLower) continue;
    if (isKnownBot(r.authorLogin, r.authorIsBot, config)) continue;
    if (r.state === "PENDING" || r.state === "DISMISSED") continue;
    const ms = toMs(r.submittedAt);
    const prev = latestReviewByReviewer.get(r.authorLogin);
    if (!prev || ms >= prev.at) {
      latestReviewByReviewer.set(r.authorLogin, { state: r.state, at: ms });
    }
  }

  const humanReviewers = Array.from(latestReviewByReviewer.keys());
  const requestedReviewers = pr.requestedReviewers.filter(
    (r) => r.toLowerCase() !== authorLower,
  );
  const candidateReviewers =
    requestedReviewers.length > 0
      ? requestedReviewers
      : humanReviewers.length > 0
        ? humanReviewers
        : [];

  const hasHumanApproval = Array.from(latestReviewByReviewer.values()).some(
    (r) => r.state === "APPROVED",
  );
  const hasActiveRequestChanges = Array.from(latestReviewByReviewer.values()).some(
    (r) => r.state === "CHANGES_REQUESTED",
  );

  // Ready to merge if approved, no unresolved blocking threads, no active REQUEST_CHANGES
  if (hasHumanApproval && unresolvedBlocking.length === 0 && !hasActiveRequestChanges) {
    return {
      waitingOn: "ready",
      actors: [pr.authorLogin],
      reason: "Approved with 0 blocking items remaining",
    };
  }

  // No reviews yet -> waiting on reviewers
  if (milestones.length === 0) {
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
  const latestCommitMs = pr.commits.reduce((max, c) => Math.max(max, toMs(c.committedAt)), 0);

  // If author pushed commits after the last review AND either blocking items are addressed
  // or the author replied last on every unresolved blocking thread -> ball is back with reviewer
  const authorRepliedLastOnAllBlocking = unresolvedBlocking.every((ct) => {
    const lastComment = ct.thread.comments[ct.thread.comments.length - 1];
    return lastComment?.authorLogin.toLowerCase() === authorLower;
  });

  if (
    latestCommitMs > lastFeedbackMs &&
    (unresolvedBlocking.length === 0 || authorRepliedLastOnAllBlocking)
  ) {
    return {
      waitingOn: "reviewer",
      actors: candidateReviewers,
      reason: `Author pushed updates after Round ${lastMilestone.round}; awaiting re-review`,
    };
  }

  if (unresolvedBlocking.length > 0 || hasActiveRequestChanges) {
    return {
      waitingOn: "author",
      actors: [pr.authorLogin],
      reason:
        unresolvedBlocking.length > 0
          ? `${unresolvedBlocking.length} blocking item(s) waiting on author`
          : "Changes requested by reviewer",
    };
  }

  return {
    waitingOn: "reviewer",
    actors: candidateReviewers,
    reason: "Waiting on reviewer sign-off",
  };
}
