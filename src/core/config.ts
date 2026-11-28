import { parse as parseYaml } from "yaml";
import { mergeConfig, type DeepPartial } from "./defaults.js";

export { DEFAULT_CONFIG, mergeConfig, type DeepPartial } from "./defaults.js";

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
): import("./types.js").TruceConfig {
  if (!yamlContent.trim()) {
    return mergeConfig();
  }
  const parsed = parseYaml(yamlContent) as unknown;
  for (const warning of validateConfigWarnings(parsed)) {
    onWarn(warning);
  }
  return mergeConfig(
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as DeepPartial<import("./types.js").TruceConfig>)
      : null,
  );
}
