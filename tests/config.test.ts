import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, parseConfigYaml, validateConfig } from "../src/core/index.js";

describe("config validation", () => {
  const strict = (yaml: string) => parseConfigYaml(yaml, () => undefined, { strict: true });

  it("rejects values that would otherwise silently fall back to defaults", () => {
    expect(() => strict("mode: Gate\n")).toThrow(/'mode' expects summary \| gate, got 'Gate'/);
    expect(() => strict("gate:\n  fail_on_needs_triage: \"true\"\n")).toThrow(
      /'gate.fail_on_needs_triage' expects boolean, got string/,
    );
    expect(() => strict("max_rounds: 0\n")).toThrow(/'max_rounds' must be >= 1/);
    expect(() => strict("max_thread_replies: 1\n")).toThrow(/'max_thread_replies' must be >= 2/);
    expect(() => strict("ai_bot_policy:\n  known_bots: coderabbitai[bot]\n")).toThrow(
      /'ai_bot_policy.known_bots' expects string\[\], got string/,
    );
    expect(() => strict("defer:\n  allowed_authors: everyone\n")).toThrow(/'defer.allowed_authors'/);
    expect(() => strict("ai_bot_policy:\n  unrated: hide\n")).toThrow(
      /'ai_bot_policy.unrated' expects collapse \| needs_triage, got 'hide'/,
    );
    expect(() => strict("gate: true\n")).toThrow(/section 'gate' expects a mapping, got boolean/);
    expect(() => strict("- mode: gate\n")).toThrow(/Top-level config must be a YAML mapping/);
  });

  it("only warns on unknown keys and accepts valid or empty sections", () => {
    const warnings: string[] = [];
    const cfg = parseConfigYaml("mode: gate\ngate:\nfuture_option: 1\nclassification:\n  extra: x\n", (m) => warnings.push(m), {
      strict: true,
    });
    expect(cfg.mode).toBe("gate");
    expect(cfg.gate).toEqual(DEFAULT_CONFIG.gate);
    expect(warnings).toEqual(["Unknown config key 'future_option'.", "Unknown config key 'classification.extra'."]);
    expect(validateConfig({ max_rounds: 5, ai_bot_policy: { max_rounds: 1 } }).errors).toEqual([]);
  });

  it("stays lenient when not strict (CLI audit), logging errors as warnings", () => {
    const warnings: string[] = [];
    const cfg = parseConfigYaml("mode: Gate\n", (m) => warnings.push(m));
    expect(cfg.mode).toBe(DEFAULT_CONFIG.mode);
    expect(warnings[0]).toMatch(/'mode' expects summary \| gate/);
  });
});
