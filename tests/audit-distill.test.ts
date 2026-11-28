import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONFIG,
  distillRulesFromPrs,
  generateAuditReport,
  parseConfigYaml,
  renderAuditMarkdown,
  renderAuditSvg,
  renderAuditTerminal,
  renderConfigTemplate,
  renderReviewMarkdown,
  renderWorkflowTemplate,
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

  it("renders valid XML-escaped shareable audit SVG cards in dark and light themes", () => {
    const prs = buildDemoPullRequests();
    prs[0] = { ...prs[0]!, title: 'fix(xss): escape <script> & "quotes" safely' };
    const report = generateAuditReport("acme/payments-api", prs, DEFAULT_CONFIG);

    const darkSvg = renderAuditSvg(report, { theme: "dark" });
    expect(darkSvg).toContain("<svg");
    expect(darkSvg).toContain("</svg>");
    expect(darkSvg).toContain("#0d1117");
    expect(darkSvg).toContain("&lt;script&gt; &amp; &quot;quotes&quot;");
    expect(darkSvg).not.toContain("<script>");

    const lightSvg = renderAuditSvg(report, { theme: "light" });
    expect(lightSvg).toContain("#ffffff");
    expect(lightSvg).toContain("PR TRUCE");
  });

  it("renders distill rules for claude-md and cursor-rules targets", () => {
    const prs = buildDemoPullRequests();
    const distilled = distillRulesFromPrs("acme/payments-api", prs, { minOccurrences: 2 });

    const claudeMd = renderReviewMarkdown(distilled, "claude-md");
    expect(claudeMd).toContain("# CLAUDE.md — Review & Convergence Rules");

    const cursorMdc = renderReviewMarkdown(distilled, "cursor-rules");
    expect(cursorMdc).toContain("alwaysApply: true");
    expect(cursorMdc).toContain("# PR Review Rules");
  });

  it("scaffolds valid workflow and parseable config templates for init", () => {
    const workflow = renderWorkflowTemplate({ actionRef: "v0.2.0" });
    expect(workflow).toContain("uses: LL333111/pr-truce@v0.2.0");
    expect(workflow).toContain("checks: write");

    const configYaml = renderConfigTemplate({ maxRounds: 2 });
    const parsed = parseConfigYaml(configYaml);
    expect(parsed.max_rounds).toBe(2);
    expect(parsed.dashboard.show_footer).toBe(true);
  });
});
