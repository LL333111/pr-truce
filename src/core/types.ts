export type ReviewState =
  | "APPROVED"
  | "CHANGES_REQUESTED"
  | "COMMENTED"
  | "DISMISSED"
  | "PENDING";

export type ActionMode = "summary" | "gate";

export type Severity = "blocking" | "needs_triage" | "non_blocking";

export type WaitingOn = "author" | "reviewer" | "ready" | "draft";

export interface SnapshotCompleteness {
  complete: boolean;
  truncatedSections: string[];
}

export interface CommitSnapshot {
  sha: string;
  committedAt: string; // ISO-8601
  pushedAt?: string; // ISO-8601
  authorLogin?: string;
}

export interface ReviewSnapshot {
  id: string;
  authorLogin: string;
  authorIsBot: boolean;
  state: ReviewState;
  submittedAt: string; // ISO-8601
  body: string;
  commitOid?: string;
}

export interface ThreadComment {
  id: string;
  authorLogin: string;
  authorIsBot: boolean;
  authorAssociation?: string;
  body: string;
  createdAt: string; // ISO-8601
  url?: string;
  reviewState?: ReviewState;
  /** Id of the review this comment was submitted with (same id space as ReviewSnapshot.id). */
  reviewId?: string;
}

export interface ReviewThread {
  id: string;
  path: string;
  line?: number | null;
  isResolved: boolean;
  isOutdated?: boolean;
  comments: ThreadComment[];
}

export interface IssueComment {
  id: string;
  authorLogin: string;
  authorIsBot: boolean;
  authorAssociation?: string;
  body: string;
  createdAt: string; // ISO-8601
  url?: string;
}

export interface PullRequestSnapshot {
  owner: string;
  repo: string;
  number: number;
  title: string;
  url: string;
  authorLogin: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  isDraft: boolean;
  createdAt: string;
  closedAt?: string | null;
  mergedAt?: string | null;
  headSha: string;
  baseRef?: string;
  headRef?: string;
  additions?: number;
  deletions?: number;
  changedFiles?: number;
  labels: string[];
  requestedReviewers: string[];
  commits: CommitSnapshot[];
  reviews: ReviewSnapshot[];
  threads: ReviewThread[];
  issueComments: IssueComment[];
  pushEvents?: string[]; // ISO-8601 timestamps from HeadRefForcePushedEvent
  fetchedAt?: string;
  completeness?: SnapshotCompleteness;
}

export interface ClassificationConfig {
  unlabeled_mode: "triage" | "review_state" | "blocking" | "non_blocking";
  blocking_prefixes: string[];
  non_blocking_prefixes: string[];
  /** Team regexes (case-insensitive, tested per line on the first lines of a comment) that mark it Must fix. */
  blocking_patterns: string[];
  /** Team regexes that mark a comment non-blocking. */
  non_blocking_patterns: string[];
}

export interface AiBotPolicyConfig {
  enabled: boolean;
  downgrade_nits: boolean;
  max_rounds: number;
  known_bots: string[];
  /**
   * Known-bot comments with no severity rating (e.g. Copilot): `collapse` lists them in a collapsed
   * "AI suggestions (unrated)" section that never blocks; `needs_triage` asks a human to confirm each.
   */
  unrated: "collapse" | "needs_triage";
  /**
   * Comments the bot itself rated medium (e.g. Gemini `medium`): `collapse` lists them with the unrated
   * AI suggestions (never block); `needs_triage` asks a human to confirm each.
   */
  medium: "collapse" | "needs_triage";
}

export interface DeferConfig {
  enabled: boolean;
  issue_labels: string[];
  resolve_thread: boolean;
  allowed_authors: "reviewer_or_maintainer" | "maintainer" | "anyone";
}

export interface CircuitBreakerConfig {
  enabled: boolean;
  label: string;
  escalate_to: string[];
}

export interface GateConfig {
  check_name: string;
  fail_on_circuit_breaker: boolean;
  fail_on_needs_triage: boolean;
}

export interface DashboardConfig {
  show_footer: boolean;
}

export type DistillTarget = "review-md" | "claude-md" | "cursor-rules";

export interface TruceConfig {
  mode: ActionMode;
  max_rounds: number;
  max_thread_replies: number;
  lock_contract_round: number;
  /** Human approvals needed before the dashboard says "Ready to merge" (other requested reviewers become optional). */
  required_approvals: number;
  classification: ClassificationConfig;
  ai_bot_policy: AiBotPolicyConfig;
  defer: DeferConfig;
  circuit_breaker: CircuitBreakerConfig;
  gate: GateConfig;
  dashboard: DashboardConfig;
}

export interface ClassifiedThread {
  thread: ReviewThread;
  severity: Severity;
  label: string | null;
  reason: string;
  originRound: number;
  isBotOrigin: boolean;
  suppressedByAiCap: boolean;
  isDeferred: boolean;
  deferredIssueNumber?: number;
  deferredIssueUrl?: string;
  deferPending?: boolean;
  isPostRoundOne: boolean;
  isLockedContractItem: boolean;
  isPingPongThread: boolean;
  replyCount: number;
  humanReplyCount: number;
  summary: string;
  url?: string;
  /** Login of the reviewer whose later approval settled this still-open thread. */
  resolvedByApproval?: string;
}

export interface RoundMilestone {
  round: number;
  startedAt: string;
  triggerReviewId?: string;
  reviewerLogin?: string;
  authorPushAfterAt?: string;
}

export interface AttentionState {
  waitingOn: WaitingOn;
  actors: string[];
  nextActors?: string[];
  reason: string;
}

export interface CircuitBreakerState {
  tripped: boolean;
  clearedBySync: boolean;
  syncClearedAt?: string;
  syncNote?: string;
  reasons: string[];
}

export interface GateVerdict {
  passed: boolean;
  checkName: string;
  title: string;
  summary: string;
}

export interface ConvergenceState {
  prNumber: number;
  prTitle: string;
  prUrl: string;
  authorLogin: string;
  currentRound: number;
  maxRounds: number;
  checkedAt: string;
  completeness: SnapshotCompleteness;
  milestones: RoundMilestone[];
  attention: AttentionState;
  classifiedThreads: ClassifiedThread[];
  unresolvedBlocking: ClassifiedThread[];
  unresolvedNeedsTriage: ClassifiedThread[];
  resolvedBlocking: ClassifiedThread[];
  resolvedThreads: ClassifiedThread[];
  unresolvedNonBlocking: ClassifiedThread[];
  /**
   * Unresolved known-bot comments folded into the "AI suggestions" section: no severity rating
   * (ai_bot_policy.unrated: collapse) or rated medium (ai_bot_policy.medium: collapse).
   */
  unresolvedAiSuggestions: ClassifiedThread[];
  deferredThreads: ClassifiedThread[];
  postRoundOneThreads: ClassifiedThread[];
  lockedContractItems: ClassifiedThread[];
  pingPongThreads: ClassifiedThread[];
  aiSuppressedThreads: ClassifiedThread[];
  activeChangeRequests: ReviewSnapshot[];
  bodyOnlyChangeRequests: ReviewSnapshot[];
  /** No human reviewer involved (solo repo + AI reviewers): AI reviews define rounds, nobody to wait on. */
  soloReview: boolean;
  /** Copilot is a requested reviewer that has not reviewed yet (its review cannot re-trigger the workflow on its own). */
  copilotReviewPending: boolean;
  statusHeadline: string;
  circuitBreaker: CircuitBreakerState;
  gate: GateVerdict;
}

export interface PrAuditSummary {
  number: number;
  title: string;
  url: string;
  authorLogin: string;
  state: "OPEN" | "CLOSED" | "MERGED";
  rounds: number;
  daysOpen: number;
  totalThreads: number;
  totalComments: number;
  postRoundOneThreads: number;
  nonBlockingThreads: number;
  pingPongThreads: number;
  aiBotThreads: number;
}

export interface SamplePostRoundOneThread {
  prNumber: number;
  path: string;
  summary: string;
  url?: string;
  round: number;
}

export interface AuditReport {
  repository: string;
  generatedAt: string;
  prsAnalyzed: number;
  maxRoundsThreshold: number;
  maxThreadRepliesThreshold: number;
  averageRounds: number;
  medianRounds: number;
  p90Rounds: number;
  maxRoundsObserved: number;
  pingPongPrCount: number;
  pingPongRatePct: number;
  averageDaysOpen: number;
  totalThreads: number;
  postRoundOnePct: number;
  nonBlockingPct: number;
  pingPongThreadPct: number;
  aiBotThreadPct: number;
  samplePostRoundOneThreads: SamplePostRoundOneThread[];
  worstOffenders: PrAuditSummary[];
  allPrs: PrAuditSummary[];
}

export interface DistilledRule {
  id: string;
  category: string;
  title: string;
  ruleText: string;
  occurrences: number;
  affectedPaths: string[];
  sampleEvidence: Array<{
    prNumber: number;
    prUrl: string;
    author: string;
    path: string;
    excerpt: string;
    commentUrl?: string;
  }>;
}

export interface DistillReport {
  repository: string;
  generatedAt: string;
  prsAnalyzed: number;
  commentsScanned: number;
  rules: DistilledRule[];
}
