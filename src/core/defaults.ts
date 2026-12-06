import type { ActionMode, DeferConfig, TruceConfig } from "./types.js";

/** Longest accepted custom classification pattern (keeps team regexes cheap to run). */
export const MAX_CLASSIFICATION_PATTERN_LENGTH = 200;

const compiledPatternCache = new Map<string, RegExp | null>();

/** Compiles a custom classification pattern case-insensitively; null when invalid or too long. */
export function compileClassificationPattern(pattern: string): RegExp | null {
  const cached = compiledPatternCache.get(pattern);
  if (cached !== undefined) return cached;
  let re: RegExp | null = null;
  if (pattern.length > 0 && pattern.length <= MAX_CLASSIFICATION_PATTERN_LENGTH) {
    try {
      re = new RegExp(pattern, "i");
    } catch {
      re = null;
    }
  }
  compiledPatternCache.set(pattern, re);
  return re;
}

export const DEFAULT_CONFIG: TruceConfig = {
  mode: "summary",
  max_rounds: 3,
  max_thread_replies: 4,
  lock_contract_round: 1,
  required_approvals: 1,
  classification: {
    unlabeled_mode: "triage",
    blocking_prefixes: [
      "blocking",
      "blocker",
      "issue",
      "bug",
      "security",
      "important",
      "critical",
      "must",
      "p0",
      "p1",
    ],
    non_blocking_prefixes: [
      "nit",
      "nitpick",
      "suggestion",
      "thought",
      "praise",
      "question",
      "chore",
      "optional",
      "fyi",
      "minor",
      "p2",
      "p3",
    ],
    blocking_patterns: [],
    non_blocking_patterns: [],
  },
  ai_bot_policy: {
    enabled: true,
    downgrade_nits: true,
    max_rounds: 2,
    unrated: "collapse",
    medium: "collapse",
    known_bots: [
      "coderabbitai[bot]",
      "cursor[bot]",
      "copilot-pull-request-reviewer[bot]",
      "chatgpt-codex-connector[bot]",
      "openai-codex[bot]",
      "qodo-merge-pro[bot]",
      "greptile-apps[bot]",
      "claude[bot]",
      "sourcery-ai[bot]",
      "github-code-quality[bot]",
      "gemini-code-assist[bot]",
    ],
  },
  defer: {
    enabled: true,
    issue_labels: ["pr-truce:deferred", "follow-up"],
    resolve_thread: true,
    allowed_authors: "reviewer_or_maintainer",
  },
  circuit_breaker: {
    enabled: false,
    label: "needs-sync",
    escalate_to: [],
  },
  gate: {
    check_name: "PR Truce Gate",
    fail_on_circuit_breaker: false,
    fail_on_needs_triage: false,
  },
  dashboard: {
    show_footer: true,
  },
};

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

function asNumber(value: unknown, fallback: number, min = 1): number {
  if (typeof value === "number" && Number.isFinite(value) && value >= min) {
    return Math.floor(value);
  }
  return fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asStringArray(value: unknown, fallback: string[]): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  }
  return [...fallback];
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : fallback;
}

export function mergeConfig(partial?: DeepPartial<TruceConfig> | null): TruceConfig {
  const input = partial ?? {};
  const mode: ActionMode =
    input.mode === "summary" || input.mode === "gate" ? input.mode : DEFAULT_CONFIG.mode;

  const unlabeled = input.classification?.unlabeled_mode;
  const unlabeledMode: TruceConfig["classification"]["unlabeled_mode"] =
    unlabeled === "triage" ||
    unlabeled === "review_state" ||
    unlabeled === "blocking" ||
    unlabeled === "non_blocking"
      ? unlabeled
      : DEFAULT_CONFIG.classification.unlabeled_mode;

  const allowedAuthorsRaw = input.defer?.allowed_authors;
  const allowedAuthors: DeferConfig["allowed_authors"] =
    allowedAuthorsRaw === "reviewer_or_maintainer" ||
    allowedAuthorsRaw === "maintainer" ||
    allowedAuthorsRaw === "anyone"
      ? allowedAuthorsRaw
      : DEFAULT_CONFIG.defer.allowed_authors;

  return {
    mode,
    max_rounds: asNumber(input.max_rounds, DEFAULT_CONFIG.max_rounds, 1),
    max_thread_replies: asNumber(input.max_thread_replies, DEFAULT_CONFIG.max_thread_replies, 2),
    lock_contract_round: asNumber(input.lock_contract_round, DEFAULT_CONFIG.lock_contract_round, 1),
    required_approvals: asNumber(input.required_approvals, DEFAULT_CONFIG.required_approvals, 1),
    classification: {
      unlabeled_mode: unlabeledMode,
      blocking_prefixes: asStringArray(
        input.classification?.blocking_prefixes,
        DEFAULT_CONFIG.classification.blocking_prefixes,
      ),
      non_blocking_prefixes: asStringArray(
        input.classification?.non_blocking_prefixes,
        DEFAULT_CONFIG.classification.non_blocking_prefixes,
      ),
      blocking_patterns: asStringArray(
        input.classification?.blocking_patterns,
        DEFAULT_CONFIG.classification.blocking_patterns,
      ).filter((p) => compileClassificationPattern(p) !== null),
      non_blocking_patterns: asStringArray(
        input.classification?.non_blocking_patterns,
        DEFAULT_CONFIG.classification.non_blocking_patterns,
      ).filter((p) => compileClassificationPattern(p) !== null),
    },
    ai_bot_policy: {
      enabled: asBoolean(input.ai_bot_policy?.enabled, DEFAULT_CONFIG.ai_bot_policy.enabled),
      downgrade_nits: asBoolean(
        input.ai_bot_policy?.downgrade_nits,
        DEFAULT_CONFIG.ai_bot_policy.downgrade_nits,
      ),
      max_rounds: asNumber(input.ai_bot_policy?.max_rounds, DEFAULT_CONFIG.ai_bot_policy.max_rounds, 1),
      known_bots: asStringArray(
        input.ai_bot_policy?.known_bots,
        DEFAULT_CONFIG.ai_bot_policy.known_bots,
      ),
      unrated:
        input.ai_bot_policy?.unrated === "needs_triage" || input.ai_bot_policy?.unrated === "collapse"
          ? input.ai_bot_policy.unrated
          : DEFAULT_CONFIG.ai_bot_policy.unrated,
      medium:
        input.ai_bot_policy?.medium === "needs_triage" || input.ai_bot_policy?.medium === "collapse"
          ? input.ai_bot_policy.medium
          : DEFAULT_CONFIG.ai_bot_policy.medium,
    },
    defer: {
      enabled: asBoolean(input.defer?.enabled, DEFAULT_CONFIG.defer.enabled),
      issue_labels: asStringArray(input.defer?.issue_labels, DEFAULT_CONFIG.defer.issue_labels),
      resolve_thread: asBoolean(input.defer?.resolve_thread, DEFAULT_CONFIG.defer.resolve_thread),
      allowed_authors: allowedAuthors,
    },
    circuit_breaker: {
      enabled: asBoolean(input.circuit_breaker?.enabled, DEFAULT_CONFIG.circuit_breaker.enabled),
      label: asString(input.circuit_breaker?.label, DEFAULT_CONFIG.circuit_breaker.label),
      escalate_to: asStringArray(
        input.circuit_breaker?.escalate_to,
        DEFAULT_CONFIG.circuit_breaker.escalate_to,
      ),
    },
    gate: {
      check_name: asString(input.gate?.check_name, DEFAULT_CONFIG.gate.check_name),
      fail_on_circuit_breaker: asBoolean(
        input.gate?.fail_on_circuit_breaker,
        DEFAULT_CONFIG.gate.fail_on_circuit_breaker,
      ),
      fail_on_needs_triage: asBoolean(
        input.gate?.fail_on_needs_triage,
        DEFAULT_CONFIG.gate.fail_on_needs_triage,
      ),
    },
    dashboard: {
      show_footer: asBoolean(input.dashboard?.show_footer, DEFAULT_CONFIG.dashboard.show_footer),
    },
  };
}
