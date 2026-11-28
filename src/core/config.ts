import { parse as parseYaml } from "yaml";
import type { TruceConfig } from "./types.js";

export const DEFAULT_CONFIG: TruceConfig = {
  max_rounds: 3,
  max_thread_replies: 4,
  lock_contract_round: 1,
  classification: {
    unlabeled_mode: "review_state",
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
  },
  ai_bot_policy: {
    enabled: true,
    downgrade_nits: true,
    max_rounds: 2,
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
    ],
  },
  defer: {
    enabled: true,
    issue_labels: ["pr-truce:deferred", "follow-up"],
    resolve_thread: true,
  },
  circuit_breaker: {
    label: "needs-sync",
    escalate_to: [],
  },
  gate: {
    check_name: "PR Truce Gate",
    fail_on_circuit_breaker: false,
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
  const unlabeled = input.classification?.unlabeled_mode;
  const unlabeledMode: TruceConfig["classification"]["unlabeled_mode"] =
    unlabeled === "review_state" || unlabeled === "blocking" || unlabeled === "non_blocking"
      ? unlabeled
      : DEFAULT_CONFIG.classification.unlabeled_mode;

  return {
    max_rounds: asNumber(input.max_rounds, DEFAULT_CONFIG.max_rounds, 1),
    max_thread_replies: asNumber(input.max_thread_replies, DEFAULT_CONFIG.max_thread_replies, 2),
    lock_contract_round: asNumber(input.lock_contract_round, DEFAULT_CONFIG.lock_contract_round, 1),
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
    },
    defer: {
      enabled: asBoolean(input.defer?.enabled, DEFAULT_CONFIG.defer.enabled),
      issue_labels: asStringArray(input.defer?.issue_labels, DEFAULT_CONFIG.defer.issue_labels),
      resolve_thread: asBoolean(input.defer?.resolve_thread, DEFAULT_CONFIG.defer.resolve_thread),
    },
    circuit_breaker: {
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
    },
    dashboard: {
      show_footer: asBoolean(input.dashboard?.show_footer, DEFAULT_CONFIG.dashboard.show_footer),
    },
  };
}

export function parseConfigYaml(yamlContent: string): TruceConfig {
  if (!yamlContent.trim()) {
    return mergeConfig();
  }
  const parsed = parseYaml(yamlContent) as DeepPartial<TruceConfig> | null;
  return mergeConfig(parsed);
}
