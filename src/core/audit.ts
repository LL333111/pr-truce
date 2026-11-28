import type {
  AuditReport,
  PrAuditSummary,
  PullRequestSnapshot,
  TruceConfig,
} from "./types.js";
import { evaluateConvergence } from "./engine.js";

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function pct(part: number, total: number): number {
  if (total === 0) return 0;
  return round1((part / total) * 100);
}

function percentile(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0;
  const idx = Math.min(
    sortedAsc.length - 1,
    Math.max(0, Math.ceil((p / 100) * sortedAsc.length) - 1),
  );
  return sortedAsc[idx] ?? 0;
}

function daysBetween(startIso: string, endIso?: string | null): number {
  const start = Date.parse(startIso);
  const end = endIso ? Date.parse(endIso) : Date.now();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  return round1((end - start) / (1000 * 60 * 60 * 24));
}

export function generateAuditReport(
  repository: string,
  prs: PullRequestSnapshot[],
  config: TruceConfig,
): AuditReport {
  const summaries: PrAuditSummary[] = [];

  let totalThreads = 0;
  let totalScopeCreep = 0;
  let totalNonBlocking = 0;
  let totalPingPongThreads = 0;
  let totalAiBotThreads = 0;

  for (const pr of prs) {
    const state = evaluateConvergence(pr, config);
    const totalComments = pr.threads.reduce((sum, t) => sum + t.comments.length, 0);
    const scopeCreepCount = state.classifiedThreads.filter(
      (t) => t.originRound > config.lock_contract_round,
    ).length;
    const nonBlockingCount = state.classifiedThreads.filter(
      (t) => t.severity === "non_blocking",
    ).length;
    const pingPongCount = state.classifiedThreads.filter(
      (t) => t.replyCount >= config.max_thread_replies,
    ).length;
    const aiBotCount = state.classifiedThreads.filter((t) => t.isBotOrigin).length;

    totalThreads += state.classifiedThreads.length;
    totalScopeCreep += scopeCreepCount;
    totalNonBlocking += nonBlockingCount;
    totalPingPongThreads += pingPongCount;
    totalAiBotThreads += aiBotCount;

    summaries.push({
      number: pr.number,
      title: pr.title,
      url: pr.url,
      authorLogin: pr.authorLogin,
      state: pr.state,
      rounds: state.currentRound,
      daysOpen: daysBetween(pr.createdAt, pr.mergedAt ?? pr.closedAt),
      totalThreads: state.classifiedThreads.length,
      totalComments,
      scopeCreepThreads: scopeCreepCount,
      nonBlockingThreads: nonBlockingCount,
      pingPongThreads: pingPongCount,
      aiBotThreads: aiBotCount,
    });
  }

  const roundsList = summaries.map((s) => s.rounds).sort((a, b) => a - b);
  const avgRounds =
    summaries.length > 0
      ? round1(roundsList.reduce((a, b) => a + b, 0) / summaries.length)
      : 0;
  const avgDays =
    summaries.length > 0
      ? round1(summaries.reduce((a, s) => a + s.daysOpen, 0) / summaries.length)
      : 0;

  const pingPongPrs = summaries.filter((s) => s.rounds > config.max_rounds);

  const worstOffenders = [...summaries]
    .sort((a, b) => b.rounds - a.rounds || b.totalComments - a.totalComments)
    .slice(0, 5);

  return {
    repository,
    generatedAt: new Date().toISOString(),
    prsAnalyzed: summaries.length,
    maxRoundsThreshold: config.max_rounds,
    averageRounds: avgRounds,
    medianRounds: percentile(roundsList, 50),
    p90Rounds: percentile(roundsList, 90),
    maxRoundsObserved: roundsList[roundsList.length - 1] ?? 0,
    pingPongPrCount: pingPongPrs.length,
    pingPongRatePct: pct(pingPongPrs.length, summaries.length),
    averageDaysOpen: avgDays,
    totalThreads,
    scopeCreepPct: pct(totalScopeCreep, totalThreads),
    nonBlockingPct: pct(totalNonBlocking, totalThreads),
    pingPongThreadPct: pct(totalPingPongThreads, totalThreads),
    aiBotThreadPct: pct(totalAiBotThreads, totalThreads),
    worstOffenders,
    allPrs: summaries,
  };
}

function bar(percent: number, width = 20): string {
  const filled = Math.round((Math.min(100, Math.max(0, percent)) / 100) * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}

export function renderAuditTerminal(report: AuditReport, useColor = true): string {
  const c = useColor
    ? {
        bold: "\x1b[1m",
        dim: "\x1b[2m",
        red: "\x1b[31m",
        green: "\x1b[32m",
        yellow: "\x1b[33m",
        cyan: "\x1b[36m",
        reset: "\x1b[0m",
      }
    : { bold: "", dim: "", red: "", green: "", yellow: "", cyan: "", reset: "" };

  const healthColor =
    report.pingPongRatePct >= 25
      ? c.red
      : report.pingPongRatePct >= 10
        ? c.yellow
        : c.green;

  const lines: string[] = [
    "",
    `${c.bold}${c.cyan}🛡️  PR TRUCE — Ping-Pong Audit Report${c.reset}`,
    `${c.dim}Repository: ${report.repository}  ·  PRs analyzed: ${report.prsAnalyzed}  ·  Threshold: >${report.maxRoundsThreshold} rounds${c.reset}`,
    `${c.dim}${"─".repeat(72)}${c.reset}`,
    "",
    `${c.bold}Review Convergence Summary${c.reset}`,
    `  Avg rounds / PR   : ${c.bold}${report.averageRounds}${c.reset}   (Median: ${report.medianRounds} · P90: ${report.p90Rounds} · Max: ${c.red}${report.maxRoundsObserved}${c.reset})`,
    `  Ping-pong PRs     : ${healthColor}${c.bold}${report.pingPongPrCount}/${report.prsAnalyzed} (${report.pingPongRatePct}%)${c.reset} exceeded ${report.maxRoundsThreshold} rounds`,
    `  Avg PR lifetime   : ${c.bold}${report.averageDaysOpen} days${c.reset}   (Total review threads: ${report.totalThreads})`,
    "",
    `${c.bold}Why Reviews Keep Looping (Root-Cause Breakdown)${c.reset}`,
    `  Round 2+ Scope Creep  ${c.yellow}${bar(report.scopeCreepPct)}${c.reset}  ${report.scopeCreepPct.toFixed(1).padStart(5)}%`,
    `  Non-Blocking / Nits   ${c.cyan}${bar(report.nonBlockingPct)}${c.reset}  ${report.nonBlockingPct.toFixed(1).padStart(5)}%`,
    `  4+ Reply Ping-Pong    ${c.red}${bar(report.pingPongThreadPct)}${c.reset}  ${report.pingPongThreadPct.toFixed(1).padStart(5)}%`,
    `  AI Bot Comments       ${c.dim}${bar(report.aiBotThreadPct)}${c.reset}  ${report.aiBotThreadPct.toFixed(1).padStart(5)}%`,
    "",
  ];

  if (report.worstOffenders.length > 0) {
    lines.push(`${c.bold}🔥 Worst Ping-Pong Offenders (Top ${report.worstOffenders.length})${c.reset}`);
    for (const pr of report.worstOffenders) {
      const title = pr.title.length > 44 ? `${pr.title.slice(0, 43)}…` : pr.title;
      const roundUnit = pr.rounds === 1 ? "round " : "rounds";
      const commentUnit = pr.totalComments === 1 ? "comment " : "comments";
      const roundBadge =
        pr.rounds > report.maxRoundsThreshold
          ? `${c.red}${String(pr.rounds).padStart(2)} ${roundUnit}${c.reset}`
          : `${c.green}${String(pr.rounds).padStart(2)} ${roundUnit}${c.reset}`;
      lines.push(
        `  #${String(pr.number).padEnd(5)} ${roundBadge}  ${String(pr.daysOpen).padStart(5)}d  ${String(pr.totalComments).padStart(3)} ${commentUnit}  ${title}`,
      );
    }
    lines.push("");
  }

  lines.push(
    `${c.dim}💡 Next step: Add .github/workflows/pr-truce.yml to cap reviews at ${report.maxRoundsThreshold} rounds and enable /defer.${c.reset}`,
  );
  lines.push("");

  return lines.join("\n");
}

export function renderAuditMarkdown(report: AuditReport): string {
  const lines: string[] = [
    `# 🛡️ PR Truce Audit — \`${report.repository}\``,
    "",
    `Analyzed **${report.prsAnalyzed}** PRs (ping-pong threshold: **>${report.maxRoundsThreshold} rounds**).`,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| :--- | :--- |",
    `| Average review rounds | **${report.averageRounds}** (Median ${report.medianRounds} · P90 ${report.p90Rounds} · Max **${report.maxRoundsObserved}**) |`,
    `| Ping-pong PRs (>${report.maxRoundsThreshold} rounds) | **${report.pingPongPrCount} / ${report.prsAnalyzed} (${report.pingPongRatePct}%)** |`,
    `| Average time open | **${report.averageDaysOpen} days** |`,
    `| Round 2+ Scope Creep threads | **${report.scopeCreepPct}%** |`,
    `| Non-blocking / Nit threads | **${report.nonBlockingPct}%** |`,
    `| 4+ reply ping-pong threads | **${report.pingPongThreadPct}%** |`,
    `| AI Bot review threads | **${report.aiBotThreadPct}%** |`,
    "",
  ];

  if (report.worstOffenders.length > 0) {
    lines.push("## 🔥 Worst Ping-Pong PRs");
    lines.push("");
    lines.push("| PR | Rounds | Days Open | Comments | Scope Creep Threads |");
    lines.push("| :--- | :---: | :---: | :---: | :---: |");
    for (const pr of report.worstOffenders) {
      lines.push(
        `| [#${pr.number} ${pr.title}](${pr.url}) | **${pr.rounds}** | ${pr.daysOpen}d | ${pr.totalComments} | ${pr.scopeCreepThreads} |`,
      );
    }
    lines.push("");
  }

  lines.push(
    "_Generated by [pr-truce](https://github.com/LL333111/pr-truce) — End 12-round PR ping-pong._",
  );
  return lines.join("\n");
}
