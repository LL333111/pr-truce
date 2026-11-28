import { parse as parseYaml } from "yaml";
import type { ActionMode, DeferConfig, TruceConfig } from "./types.js";

export const DEFAULT_CONFIG: TruceConfig = {
  mode: "summary",
  max_rounds: 3,
  max_thread_replies: 4,
  lock_contract_round: 1,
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
    },
    dashboard: {
      show_footer: asBoolean(input.dashboard?.show_footer, DEFAULT_CONFIG.dashboard.show_footer),
    },
  };
}

const SCHEMA_SPEC: Record<string, Record<string, "boolean" | "number" | "string" | "string[]"> | "boolean" | "number" | "string"> = {
  mode: "string",
  max_rounds: "number",
  max_thread_replies: "number",
  lock_contract_round: "number",
  classification: {
    unlabeled_mode: "string",
    blocking_prefixes: "string[]",
    non_blocking_prefixes: "string[]",
  },
  ai_bot_policy: {
    enabled: "boolean",
    downgrade_nits: "boolean",
    max_rounds: "number",
    known_bots: "string[]",
  },
  defer: {
    enabled: "boolean",
    issue_labels: "string[]",
    resolve_thread: "boolean",
    allowed_authors: "string",
  },
  circuit_breaker: {
    enabled: "boolean",
    label: "string",
    escalate_to: "string[]",
  },
  gate: {
    check_name: "string",
    fail_on_circuit_breaker: "boolean",
  },
  dashboard: {
    show_footer: "boolean",
  },
};

function matchesExpectedType(value: unknown, expected: "boolean" | "number" | "string" | "string[]"): boolean {
  if (expected === "boolean") return typeof value === "boolean";
  if (expected === "number") return typeof value === "number" && Number.isFinite(value);
  if (expected === "string") return typeof value === "string";
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

export function validateConfigWarnings(raw: unknown): string[] {
  if (raw === null || raw === undefined) return [];
  if (typeof raw !== "object" || Array.isArray(raw)) {
    return ["Top-level config must be a YAML mapping/object."];
  }

  const warnings: string[] = [];
  const obj = raw as Record<string, unknown>;

  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) continue;
    const spec = SCHEMA_SPEC[key];
    if (!spec) {
      warnings.push(`Unknown config key '${key}'.`);
      continue;
    }
    if (typeof spec === "string") {
      if (!matchesExpectedType(val, spec)) {
        warnings.push(`Config key '${key}' expects ${spec}, got ${typeof val}.`);
      } else if (key === "mode" && val !== "summary" && val !== "gate") {
        warnings.push(`Config key 'mode' expects 'summary' | 'gate', got '${String(val)}'.`);
      }
    } else {
      if (typeof val !== "object" || val === null || Array.isArray(val)) {
        warnings.push(`Config section '${key}' expects an object.`);
        continue;
      }
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        if (subVal === undefined) continue;
        const subSpec = spec[subKey];
        if (!subSpec) {
          warnings.push(`Unknown config key '${key}.${subKey}'.`);
          continue;
        }
        if (!matchesExpectedType(subVal, subSpec)) {
          warnings.push(`Config key '${key}.${subKey}' expects ${subSpec}, got ${typeof subVal}.`);
        } else if (
          key === "classification" &&
          subKey === "unlabeled_mode" &&
          !["triage", "review_state", "blocking", "non_blocking"].includes(String(subVal))
        ) {
          warnings.push(
            `Config key 'classification.unlabeled_mode' expects triage | review_state | blocking | non_blocking, got '${String(subVal)}'.`,
          );
        } else if (
          key === "defer" &&
          subKey === "allowed_authors" &&
          !["reviewer_or_maintainer", "maintainer", "anyone"].includes(String(subVal))
        ) {
          warnings.push(
            `Config key 'defer.allowed_authors' expects reviewer_or_maintainer | maintainer | anyone, got '${String(subVal)}'.`,
          );
        }
      }
    }
  }

  return warnings;
}

export function parseConfigYaml(
  yamlContent: string,
  onWarn: (message: string) => void = (msg) => console.warn(`[pr-truce] Config warning: ${msg}`),
): TruceConfig {
  if (!yamlContent.trim()) {
    return mergeConfig();
  }
  const parsed = parseYaml(yamlContent) as unknown;
  for (const warning of validateConfigWarnings(parsed)) {
    onWarn(warning);
  }
  return mergeConfig(
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as DeepPartial<TruceConfig>)
      : null,
  );
}
