import { describe, expect, it } from "vitest";
import { parseArgs, parsePositiveInt } from "../src/cli/index.js";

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

  it("validates positive integers and rejects 0, negative numbers, and NaN", () => {
    expect(parsePositiveInt("25", 30)).toBe(25);
    expect(parsePositiveInt("0", 30)).toBe(30);
    expect(parsePositiveInt("-5", 30)).toBe(30);
    expect(parsePositiveInt("abc", 30)).toBe(30);
    expect(parsePositiveInt(true, 30)).toBe(30);
    expect(parsePositiveInt(undefined, 30)).toBe(30);
  });
});
