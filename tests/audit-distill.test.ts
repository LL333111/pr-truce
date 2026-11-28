import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONFIG,
  distillRulesFromPrs,
  generateAuditReport,
  parseConfigYaml,
  renderAuditMarkdown,
  renderAuditTerminal,
  renderReviewMarkdown,
} from "../src/core/index.js";
import { buildDemoPullRequests } from "../src/cli/demo-data.js";

describe("audit & distill & config", () => {
  it("generates accurate ping-pong audit report from demo PRs", () => {
    const prs = buildDemoPullRequests();
    const report = generateAuditReport("acme/payments-api", prs, DEFAULT_CONFIG);

    expect(report.prsAnalyzed).toBe(4);
    expect(report.maxRoundsObserved).toBe(4);
    expect(report.pingPongPrCount).toBe(2); // PR #412 (4 rounds) and PR #409 (4 rounds)
    expect(report.pingPongRatePct).toBe(50);
    expect(report.worstOffenders[0]?.number).toBe(412);
    expect(report.aiBotThreadPct).toBeGreaterThan(0);

    const terminal = renderAuditTerminal(report, false);
    expect(terminal).toContain("PR TRUCE — Ping-Pong Audit Report");
    expect(terminal).toContain("#412");

    const markdown = renderAuditMarkdown(report);
    expect(markdown).toContain("## 🔥 Worst Ping-Pong PRs");
    expect(markdown).toContain("#412");
  });

  it("distills recurring team rules into REVIEW.md and excludes bots by default", () => {
    const prs = buildDemoPullRequests();
    const distilled = distillRulesFromPrs("acme/payments-api", prs, { minOccurrences: 2 });

    expect(distilled.prsAnalyzed).toBe(4);
    expect(distilled.rules.length).toBeGreaterThanOrEqual(2);
    const ids = distilled.rules.map((r) => r.id);
    expect(ids).toContain("tests-coverage");

    const md = renderReviewMarkdown(distilled);
    expect(md).toContain("# REVIEW.md — Distilled Team Rules");
    expect(md).toContain("seen 2x");
  });

  it("parses YAML config with partial overrides cleanly", () => {
    const cfg = parseConfigYaml(`
max_rounds: 2
ai_bot_policy:
  max_rounds: 1
circuit_breaker:
  label: "call-truce"
  escalate_to:
    - "@tech-lead"
`);

    expect(cfg.max_rounds).toBe(2);
    expect(cfg.ai_bot_policy.max_rounds).toBe(1);
    expect(cfg.ai_bot_policy.downgrade_nits).toBe(true); // preserved default
    expect(cfg.circuit_breaker.label).toBe("call-truce");
    expect(cfg.circuit_breaker.escalate_to).toEqual(["@tech-lead"]);
  });
});
