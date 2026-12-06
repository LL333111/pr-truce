import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_ACTION_REF, PR_TRUCE_VERSION, renderWorkflowTemplate } from "../src/core/index.js";

describe("version", () => {
  it("matches package.json and is the default Action ref in generated workflows", () => {
    const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
    expect(PR_TRUCE_VERSION).toBe(pkg.version);
    expect(DEFAULT_ACTION_REF).toBe(`v${pkg.version}`);
    expect(renderWorkflowTemplate({})).toContain(`uses: LL333111/pr-truce@v${pkg.version}`);
    for (const readme of ["../README.md", "../README.zh-CN.md"]) {
      expect(readFileSync(new URL(readme, import.meta.url), "utf8")).toContain(`LL333111/pr-truce@v${pkg.version}`);
    }
  });
});
