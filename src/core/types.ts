export type ReviewState =
  | "APPROVED"
  | "CHANGES_REQUESTED"
  | "COMMENTED"
  | "DISMISSED"
  | "PENDING";

export type Severity = "blocking" | "non_blocking";

export type WaitingOn = "author" | "reviewer" | "ready" | "draft";

export interface CommitSnapshot {
  sha: string;
  committedAt: string; // ISO-8601
  authorLogin?: string;
  changedFiles?: string[];
}

export interface ReviewSnapshot {
  id: string;
  authorLogin: string;
  authorIsBot: boolean;
  state: ReviewState;
  submittedAt: string; // ISO-8601
  body: string;
}

export interface ThreadComment {
  id: string;
  authorLogin: string;
  authorIsBot: boolean;
  body: string;
  createdAt: string; // ISO-8601
  url?: string;
  reviewState?: ReviewState;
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
}

export interface ClassificationConfig {
  unlabeled_mode: "review_state" | "blocking" | "non_blocking";
  blocking_prefixes: string[];
  non_blocking_prefixes: string[];
}

export interface AiBotPolicyConfig {
  enabled: boolean;
  downgrade_nits: boolean;
  max_rounds: number;
  known_bots: string[];
}

export interface DeferConfig {
  enabled: boolean;
  issue_labels: string[];
  resolve_thread: boolean;
}

export interface CircuitBreakerConfig {
  label: string;
  escalate_to: string[];
}

export interface GateConfig {
  check_name: string;
  fail_on_circuit_breaker: boolean;
}

export interface DashboardConfig {
  show_footer: boolean;
}

export type DistillTarget = "review-md" | "claude-md" | "cursor-rules";

export interface TruceConfig {
  max_rounds: number;
  max_thread_replies: number;
  lock_contract_round: number;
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
  isLockedContractItem: boolean;
  isScopeCreep: boolean;
  isPingPongThread: boolean;
  replyCount: number;
  summary: string;
  url?: string;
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
  milestones: RoundMilestone[];
  attention: AttentionState;
  classifiedThreads: ClassifiedThread[];
  unresolvedBlocking: ClassifiedThread[];
  resolvedBlocking: ClassifiedThread[];
  unresolvedNonBlocking: ClassifiedThread[];
  lockedContractItems: ClassifiedThread[];
  scopeCreepThreads: ClassifiedThread[];
  pingPongThreads: ClassifiedThread[];
  aiSuppressedThreads: ClassifiedThread[];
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
  scopeCreepThreads: number;
  nonBlockingThreads: number;
  pingPongThreads: number;
  aiBotThreads: number;
}

export interface AuditReport {
  repository: string;
  generatedAt: string;
  prsAnalyzed: number;
  maxRoundsThreshold: number;
  averageRounds: number;
  medianRounds: number;
  p90Rounds: number;
  maxRoundsObserved: number;
  pingPongPrCount: number;
  pingPongRatePct: number;
  averageDaysOpen: number;
  totalThreads: number;
  scopeCreepPct: number;
  nonBlockingPct: number;
  pingPongThreadPct: number;
  aiBotThreadPct: number;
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
