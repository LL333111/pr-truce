import { describe, expect, it } from "vitest";
import { classifyThread, mergeConfig, parseConfigYaml } from "../src/core/index.js";
import type { ReviewThread } from "../src/core/types.js";

function thread(body: string, opts: { author?: string; isBot?: boolean; replies?: string[] } = {}): ReviewThread {
  return {
    id: "t1",
    path: "src/app.ts",
    line: 1,
    isResolved: false,
    comments: [
      { id: "c1", authorLogin: opts.author ?? "bob", authorIsBot: opts.isBot ?? false, body, createdAt: "2026-11-20T10:00:00Z" },
      ...(opts.replies ?? []).map((b, i) => ({
        id: `r${i}`,
        authorLogin: opts.author ?? "bob",
        authorIsBot: false,
        body: b,
        createdAt: `2026-11-20T1${i + 1}:00:00Z`,
      })),
    ],
  };
}

const yaml = String.raw`
classification:
  blocking_patterns: ['^\s*🚨', '\bdo not merge\b']
  non_blocking_patterns: ['^\s*💅', '\btake it or leave it\b']
`;

describe("custom classification patterns", () => {
  const cfg = parseConfigYaml(yaml, () => undefined, { strict: true });

  it("loads team patterns from YAML", () => {
    expect(cfg.classification.blocking_patterns).toEqual(["^\\s*🚨", "\\bdo not merge\\b"]);
    expect(cfg.classification.non_blocking_patterns).toHaveLength(2);
  });

  it("marks Must fix and non-blocking by team markers, case-insensitively", () => {
    const sev = (body: string) => classifyThread(thread(body), 1, cfg);
    expect(sev("🚨 This leaks the session token").severity).toBe("blocking");
    expect(sev("Looks fine but DO NOT MERGE until the migration lands").severity).toBe("blocking");
    expect(sev("💅 maybe tidy this up").severity).toBe("non_blocking");
    expect(sev("Rename x? Take it or leave it.").severity).toBe("non_blocking");
    expect(sev("🚨 x").reason).toBe("Team pattern /^\\s*🚨/");
    // Unmatched comments fall through to the built-in rules
    expect(sev("nit: spacing").severity).toBe("non_blocking");
    expect(sev("Why is this here?").severity).toBe("needs_triage");
  });

  it("checks blocking patterns first and only the first few lines", () => {
    expect(classifyThread(thread("💅 small thing\n🚨 actually a bug"), 1, cfg).severity).toBe("blocking");
    const deep = ["line 1", "line 2", "line 3", "line 4", "line 5", "do not merge"].join("\n");
    expect(classifyThread(thread(deep), 1, cfg).severity).toBe("needs_triage");
  });

  it("runs before built-in prefixes and AI bot ratings, but after explicit slash commands", () => {
    expect(classifyThread(thread("nit: do not merge yet, tests are red"), 1, cfg).severity).toBe("blocking");
    const bot = thread("_🧹 Nitpick_\n\n🚨 This deletes every user", { author: "coderabbitai[bot]", isBot: true });
    expect(classifyThread(bot, 1, cfg).severity).toBe("blocking");
    const overridden = classifyThread(thread("🚨 leak", { replies: ["/non-blocking"] }), 1, cfg, "alice");
    expect(overridden.severity).toBe("non_blocking");
  });

  it("rejects invalid or overlong patterns in strict mode and drops them otherwise", () => {
    const strict = (y: string) => parseConfigYaml(y, () => undefined, { strict: true });
    expect(() => strict("classification:\n  blocking_patterns: ['(unclosed']\n")).toThrow(
      /'classification.blocking_patterns' has an invalid regular expression/,
    );
    expect(() => strict(`classification:\n  non_blocking_patterns: ['${"a".repeat(201)}']\n`)).toThrow(/longer than 200/);
    expect(() => strict("classification:\n  blocking_patterns: '🚨'\n")).toThrow(/expects string\[\]/);

    const lenient = mergeConfig({ classification: { blocking_patterns: ["(unclosed", "ok"] } });
    expect(lenient.classification.blocking_patterns).toEqual(["ok"]);
    expect(mergeConfig().classification.blocking_patterns).toEqual([]);
  });
});
