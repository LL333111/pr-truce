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

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function truncateText(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export interface AuditSvgOptions {
  theme?: "dark" | "light";
}

/**
 * Renders a shareable SVG audit card suitable for READMEs, Slack/Discord, X, and team retros.
 */
export function renderAuditSvg(report: AuditReport, options: AuditSvgOptions = {}): string {
  const isLight = options.theme === "light";
  const palette = isLight
    ? {
        bg: "#ffffff",
        cardBg: "#f6f8fa",
        border: "#d0d7de",
        text: "#1f2328",
        muted: "#656d76",
        track: "#eaeef2",
        accent: "#0969da",
        red: "#cf222e",
        redBg: "#ffebe9",
        amber: "#9a6700",
        amberBg: "#fff8c5",
        green: "#1a7f37",
        greenBg: "#dafbe1",
        cyan: "#0550ae",
        purple: "#8250df",
        pillBg: "#eaeef2",
      }
    : {
        bg: "#0d1117",
        cardBg: "#161b22",
        border: "#30363d",
        text: "#e6edf3",
        muted: "#8b949e",
        track: "#21262d",
        accent: "#58a6ff",
        red: "#f85149",
        redBg: "#3d1a1d",
        amber: "#d29922",
        amberBg: "#342811",
        green: "#3fb950",
        greenBg: "#122f1d",
        cyan: "#39c5cf",
        purple: "#a371f7",
        pillBg: "#21262d",
      };

  const offenders = report.worstOffenders.slice(0, 4);
  const offendersHeight = offenders.length > 0 ? 52 + offenders.length * 34 : 0;
  const width = 840;
  const height = 352 + offendersHeight;

  const rateColor =
    report.pingPongRatePct >= 25
      ? palette.red
      : report.pingPongRatePct >= 10
        ? palette.amber
        : palette.green;
  const rateBg =
    report.pingPongRatePct >= 25
      ? palette.redBg
      : report.pingPongRatePct >= 10
        ? palette.amberBg
        : palette.greenBg;
  const healthLabel =
    report.pingPongRatePct >= 25
      ? "HIGH PING-PONG"
      : report.pingPongRatePct >= 10
        ? "MODERATE LOOPING"
        : "HEALTHY CONVERGENCE";

  const breakdownRows = [
    { label: "Round 2+ Scope Creep", pct: report.scopeCreepPct, color: palette.amber },
    { label: "Non-Blocking / Nits", pct: report.nonBlockingPct, color: palette.cyan },
    { label: "4+ Reply Ping-Pong", pct: report.pingPongThreadPct, color: palette.red },
    { label: "AI Bot Comments", pct: report.aiBotThreadPct, color: palette.purple },
  ];

  const barMaxWidth = 420;
  const breakdownSvg = breakdownRows
    .map((row, idx) => {
      const y = 224 + idx * 28;
      const fillW = Math.max(row.pct > 0 ? 4 : 0, Math.round((Math.min(100, row.pct) / 100) * barMaxWidth));
      return `
    <text x="44" y="${y + 12}" fill="${palette.text}" font-size="13" font-weight="500">${escapeXml(row.label)}</text>
    <rect x="228" y="${y}" width="${barMaxWidth}" height="14" rx="7" fill="${palette.track}" />
    <rect x="228" y="${y}" width="${fillW}" height="14" rx="7" fill="${row.color}" />
    <text x="796" y="${y + 12}" text-anchor="end" fill="${palette.muted}" font-size="13" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${row.pct.toFixed(1)}%</text>`;
    })
    .join("");

  const offendersSvg =
    offenders.length > 0
      ? `
  <text x="32" y="366" fill="${palette.text}" font-size="14" font-weight="600">Worst Ping-Pong PRs</text>
  <rect x="32" y="378" width="776" height="${offenders.length * 34 + 14}" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" />
  ${offenders
    .map((pr, idx) => {
      const y = 404 + idx * 34;
      const isOver = pr.rounds > report.maxRoundsThreshold;
      const badgeBg = isOver ? palette.redBg : palette.greenBg;
      const badgeFg = isOver ? palette.red : palette.green;
      const roundText = `${pr.rounds} ${pr.rounds === 1 ? "round" : "rounds"}`;
      const meta = `${pr.daysOpen}d · ${pr.totalComments} comments`;
      return `
  <text x="48" y="${y}" fill="${palette.accent}" font-size="13" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">#${pr.number}</text>
  <rect x="108" y="${y - 14}" width="84" height="20" rx="10" fill="${badgeBg}" />
  <text x="150" y="${y}" text-anchor="middle" fill="${badgeFg}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(roundText)}</text>
  <text x="208" y="${y}" fill="${palette.text}" font-size="13">${escapeXml(truncateText(pr.title, 48))}</text>
  <text x="792" y="${y}" text-anchor="end" fill="${palette.muted}" font-size="12" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(meta)}</text>`;
    })
    .join("")}`
      : "";

  const footerY = height - 18;
  const repoLabel = escapeXml(truncateText(report.repository, 42));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="PR Truce Audit Report for ${repoLabel}">
  <defs>
    <linearGradient id="truce-accent" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="50%" stop-color="#6366f1" />
      <stop offset="100%" stop-color="#3fb950" />
    </linearGradient>
    <clipPath id="card-clip">
      <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" />
    </clipPath>
  </defs>

  <g clip-path="url(#card-clip)" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <rect width="${width}" height="${height}" fill="${palette.bg}" />
    <rect x="0" y="0" width="${width}" height="4" fill="url(#truce-accent)" />

    <!-- Header -->
    <g transform="translate(32, 26)">
      <path d="M14 2 L25 6.5 V15 C25 22 20 27.5 14 30 C8 27.5 3 22 3 15 V6.5 Z" fill="url(#truce-accent)" opacity="0.2" stroke="${palette.accent}" stroke-width="1.8" />
      <path d="M9.5 16 L12.8 19.2 L19 12.5" fill="none" stroke="${palette.green}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      <text x="36" y="16" fill="${palette.text}" font-size="18" font-weight="700">PR TRUCE</text>
      <text x="134" y="16" fill="${palette.muted}" font-size="14">· Ping-Pong Audit Report</text>
      <text x="36" y="35" fill="${palette.muted}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${repoLabel}  ·  ${report.prsAnalyzed} PRs analyzed  ·  threshold &gt;${report.maxRoundsThreshold} rounds</text>
    </g>

    <!-- Health status pill -->
    <rect x="646" y="30" width="162" height="26" rx="13" fill="${rateBg}" />
    <text x="727" y="47" text-anchor="middle" fill="${rateColor}" font-size="11" font-weight="700" letter-spacing="0.5">${healthLabel}</text>

    <!-- 4 KPI Cards -->
    <g transform="translate(32, 86)">
      <rect x="0" y="0" width="184" height="86" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="16" y="24" fill="${palette.muted}" font-size="11.5" font-weight="600">AVG ROUNDS / PR</text>
      <text x="16" y="55" fill="${palette.text}" font-size="26" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.averageRounds}</text>
      <text x="16" y="73" fill="${palette.muted}" font-size="11">P50: ${report.medianRounds} · P90: ${report.p90Rounds} · Max: ${report.maxRoundsObserved}</text>

      <rect x="197" y="0" width="184" height="86" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="213" y="24" fill="${palette.muted}" font-size="11.5" font-weight="600">PING-PONG PRS</text>
      <text x="213" y="55" fill="${rateColor}" font-size="26" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.pingPongRatePct}%</text>
      <text x="213" y="73" fill="${palette.muted}" font-size="11">${report.pingPongPrCount} of ${report.prsAnalyzed} exceeded ${report.maxRoundsThreshold} rounds</text>

      <rect x="394" y="0" width="184" height="86" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="410" y="24" fill="${palette.muted}" font-size="11.5" font-weight="600">AVG TIME OPEN</text>
      <text x="410" y="55" fill="${palette.text}" font-size="26" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.averageDaysOpen}d</text>
      <text x="410" y="73" fill="${palette.muted}" font-size="11">${report.totalThreads} total review threads</text>

      <rect x="591" y="0" width="185" height="86" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="607" y="24" fill="${palette.muted}" font-size="11.5" font-weight="600">SCOPE CREEP</text>
      <text x="607" y="55" fill="${palette.amber}" font-size="26" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.scopeCreepPct}%</text>
      <text x="607" y="73" fill="${palette.muted}" font-size="11">Threads added in Round 2+</text>
    </g>

    <!-- Root-Cause Breakdown -->
    <text x="32" y="200" fill="${palette.text}" font-size="14" font-weight="600">Why Reviews Keep Looping (Root-Cause Breakdown)</text>
    <rect x="32" y="210" width="776" height="132" rx="10" fill="${palette.cardBg}" stroke="${palette.border}" />${breakdownSvg}
    ${offendersSvg}

    <!-- Footer -->
    <text x="32" y="${footerY}" fill="${palette.muted}" font-size="11.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">Run on your repo: npx pr-truce audit ${repoLabel} --format svg</text>
    <text x="808" y="${footerY}" text-anchor="end" fill="${palette.accent}" font-size="11.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">github.com/LL333111/pr-truce</text>
  </g>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="14" fill="none" stroke="${palette.border}" />
</svg>`;
}
