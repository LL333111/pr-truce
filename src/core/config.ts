import { parse as parseYaml } from "yaml";
import {
  compileClassificationPattern,
  MAX_CLASSIFICATION_PATTERN_LENGTH,
  mergeConfig,
  type DeepPartial,
} from "./defaults.js";

export { DEFAULT_CONFIG, mergeConfig, type DeepPartial } from "./defaults.js";

const SCHEMA_SPEC: Record<string, Record<string, "boolean" | "number" | "string" | "string[]"> | "boolean" | "number" | "string"> = {
  mode: "string",
  max_rounds: "number",
  max_thread_replies: "number",
  lock_contract_round: "number",
  required_approvals: "number",
  classification: {
    unlabeled_mode: "string",
    blocking_prefixes: "string[]",
    non_blocking_prefixes: "string[]",
    blocking_patterns: "string[]",
    non_blocking_patterns: "string[]",
  },
  ai_bot_policy: {
    enabled: "boolean",
    downgrade_nits: "boolean",
    max_rounds: "number",
    known_bots: "string[]",
    unrated: "string",
    medium: "string",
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
    fail_on_needs_triage: "boolean",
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

/** Minimum accepted value for numeric keys (values below it would silently fall back to defaults). */
const NUMBER_MINIMUMS: Record<string, number> = {
  max_rounds: 1,
  max_thread_replies: 2,
  lock_contract_round: 1,
  required_approvals: 1,
  "ai_bot_policy.max_rounds": 1,
};

const ENUM_VALUES: Record<string, string[]> = {
  mode: ["summary", "gate"],
  "classification.unlabeled_mode": ["triage", "review_state", "blocking", "non_blocking"],
  "defer.allowed_authors": ["reviewer_or_maintainer", "maintainer", "anyone"],
  "ai_bot_policy.unrated": ["collapse", "needs_triage"],
  "ai_bot_policy.medium": ["collapse", "needs_triage"],
};

function describeType(value: unknown): string {
  if (Array.isArray(value)) return "list";
  if (value === null) return "null";
  return typeof value;
}

function checkValue(path: string, value: unknown, expected: "boolean" | "number" | "string" | "string[]", errors: string[]): void {
  if (!matchesExpectedType(value, expected)) {
    errors.push(`Config key '${path}' expects ${expected}, got ${describeType(value)} (${JSON.stringify(value)}).`);
    return;
  }
  const allowed = ENUM_VALUES[path];
  if (allowed && !allowed.includes(String(value))) {
    errors.push(`Config key '${path}' expects ${allowed.join(" | ")}, got '${String(value)}'.`);
    return;
  }
  if (path === "classification.blocking_patterns" || path === "classification.non_blocking_patterns") {
    for (const pattern of value as string[]) {
      if (pattern.length > MAX_CLASSIFICATION_PATTERN_LENGTH) {
        errors.push(`Config key '${path}' has a pattern longer than ${MAX_CLASSIFICATION_PATTERN_LENGTH} characters.`);
      } else if (!compileClassificationPattern(pattern)) {
        errors.push(`Config key '${path}' has an invalid regular expression: ${JSON.stringify(pattern)}.`);
      }
    }
    return;
  }
  const min = NUMBER_MINIMUMS[path];
  if (min !== undefined && (typeof value !== "number" || value < min)) {
    errors.push(`Config key '${path}' must be >= ${min}, got ${String(value)}.`);
  }
}

/**
 * Validates a parsed config. `errors` are values PR Truce would otherwise silently replace with
 * defaults (wrong type, unknown enum value, out-of-range number, non-mapping section); `warnings`
 * are unknown keys, which are ignored.
 */
export function validateConfig(raw: unknown): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (raw === null || raw === undefined) return { errors, warnings };
  if (typeof raw !== "object" || Array.isArray(raw)) {
    errors.push("Top-level config must be a YAML mapping/object.");
    return { errors, warnings };
  }

  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (val === undefined) continue;
    const spec = SCHEMA_SPEC[key];
    if (!spec) {
      warnings.push(`Unknown config key '${key}'.`);
      continue;
    }
    if (typeof spec === "string") {
      checkValue(key, val, spec, errors);
      continue;
    }
    if (val === null) continue; // an empty section (`gate:`) means "use defaults"
    if (typeof val !== "object" || Array.isArray(val)) {
      errors.push(`Config section '${key}' expects a mapping, got ${describeType(val)}.`);
      continue;
    }
    for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
      if (subVal === undefined) continue;
      const subSpec = spec[subKey];
      if (!subSpec) {
        warnings.push(`Unknown config key '${key}.${subKey}'.`);
        continue;
      }
      checkValue(`${key}.${subKey}`, subVal, subSpec, errors);
    }
  }

  return { errors, warnings };
}

/** All problems (errors and warnings) as one list. Kept for callers that only log. */
export function validateConfigWarnings(raw: unknown): string[] {
  const { errors, warnings } = validateConfig(raw);
  return [...errors, ...warnings];
}

export function parseConfigYaml(
  yamlContent: string,
  onWarn: (message: string) => void = (msg) => console.warn(`[pr-truce] Config warning: ${msg}`),
  options: { strict?: boolean } = {},
): import("./types.js").TruceConfig {
  if (!yamlContent.trim()) {
    return mergeConfig();
  }
  const parsed = parseYaml(yamlContent) as unknown;
  const { errors, warnings } = validateConfig(parsed);
  if (options.strict && errors.length > 0) {
    throw new Error(`Invalid config: ${errors.join(" ")}`);
  }
  for (const message of [...errors, ...warnings]) {
    onWarn(message);
  }
  return mergeConfig(
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as DeepPartial<import("./types.js").TruceConfig>)
      : null,
  );
}
