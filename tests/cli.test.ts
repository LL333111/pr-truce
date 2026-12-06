import { describe, expect, it } from "vitest";
import { filterPrsSince, parseArgs, parsePositiveInt, parseSince } from "../src/cli/index.js";

describe("CLI argument parsing", () => {
  it("handles boolean flags placed before positional repository slug", () => {
    const audit = parseArgs(["node", "pr-truce", "audit", "--no-color", "acme/demo", "--limit", "20"]);
    expect(audit.command).toBe("audit");
    expect(audit.target).toBe("acme/demo");
    expect(audit.flags["no-color"]).toBe(true);
    expect(audit.flags.limit).toBe("20");

    const distill = parseArgs([
      "node",
      "pr-truce",
      "distill",
      "--include-bots",
      "--force",
      "acme/demo",
    ]);
    expect(distill.command).toBe("distill");
    expect(distill.target).toBe("acme/demo");
    expect(distill.flags["include-bots"]).toBe(true);
    expect(distill.flags.force).toBe(true);
  });

  it("reads --help and -h after a subcommand so `init --help` never writes files", () => {
    expect(parseArgs(["node", "pr-truce", "init", "--help"]).flags.help).toBe(true);
    expect(parseArgs(["node", "pr-truce", "init", "-h"]).flags.help).toBe(true);
    const audit = parseArgs(["node", "pr-truce", "audit", "-h", "acme/demo"]);
    expect(audit.flags.help).toBe(true);
    expect(audit.target).toBe("acme/demo");
    expect(parseArgs(["node", "pr-truce", "init"]).flags.help).toBeUndefined();
  });

  it("validates positive integers and rejects 0, negative numbers, and NaN", () => {
    expect(parsePositiveInt("25", 30)).toBe(25);
    expect(parsePositiveInt("0", 30)).toBe(30);
    expect(parsePositiveInt("-5", 30)).toBe(30);
    expect(parsePositiveInt("abc", 30)).toBe(30);
    expect(parsePositiveInt(true, 30)).toBe(30);
    expect(parsePositiveInt(undefined, 30)).toBe(30);
  });

  it("parses --since as a relative window or a calendar date, and rejects anything else", () => {
    const now = Date.parse("2026-12-06T12:00:00Z");
    expect(parseSince(undefined, now)).toBeUndefined();
    expect(parseSince("30d", now)).toBe(Date.parse("2026-11-06T12:00:00Z"));
    expect(parseSince("2w", now)).toBe(Date.parse("2026-11-22T12:00:00Z"));
    expect(parseSince("2026-11-01", now)).toBe(Date.parse("2026-11-01T00:00:00Z"));
    for (const bad of ["30", "0d", "last month", "2026-13-45x", true] as const) {
      expect(() => parseSince(bad, now)).toThrow(/Invalid --since/);
    }
  });

  it("filters PRs by creation time", () => {
    const prs = [
      { number: 1, createdAt: "2026-10-01T00:00:00Z" },
      { number: 2, createdAt: "2026-11-15T00:00:00Z" },
      { number: 3, createdAt: "2026-12-01T00:00:00Z" },
    ];
    expect(filterPrsSince(prs, undefined).map((p) => p.number)).toEqual([1, 2, 3]);
    expect(filterPrsSince(prs, Date.parse("2026-11-15T00:00:00Z")).map((p) => p.number)).toEqual([2, 3]);
  });
});
