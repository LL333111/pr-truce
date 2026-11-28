import type {
  AuditReport,
  PrAuditSummary,
  PullRequestSnapshot,
  SamplePostRoundOneThread,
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
  const postRoundOneCandidates: Array<SamplePostRoundOneThread & { prRounds: number }> = [];

  let totalThreads = 0;
  let totalPostRoundOne = 0;
  let totalScopeCreep = 0;
  let totalNonBlocking = 0;
  let totalPingPongThreads = 0;
  let totalAiBotThreads = 0;

  for (const pr of prs) {
    const state = evaluateConvergence(pr, config);
    const totalComments = pr.threads.reduce((sum, t) => sum + t.comments.length, 0);
    const postRoundOneThreads = state.classifiedThreads.filter(
      (t) => t.originRound > config.lock_contract_round,
    );
    const postRoundOneCount = postRoundOneThreads.length;
    const scopeCreepCount = state.scopeCreepThreads.length;
    const nonBlockingCount = state.classifiedThreads.filter(
      (t) => t.severity === "non_blocking",
    ).length;
    const pingPongCount = state.classifiedThreads.filter(
      (t) =>
        t.severity !== "non_blocking" &&
        !t.isDeferred &&
        t.humanReplyCount >= config.max_thread_replies,
    ).length;
    const aiBotCount = state.classifiedThreads.filter((t) => t.isBotOrigin).length;

    for (const t of postRoundOneThreads) {
      postRoundOneCandidates.push({
        prNumber: pr.number,
        path: t.thread.line ? `${t.thread.path}:${t.thread.line}` : t.thread.path,
        summary: t.summary,
        url: t.url ?? pr.url,
        round: t.originRound,
        prRounds: state.currentRound,
      });
    }

    totalThreads += state.classifiedThreads.length;
    totalPostRoundOne += postRoundOneCount;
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
      postRoundOneThreads: postRoundOneCount,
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

  const samplePostRoundOneThreads: SamplePostRoundOneThread[] = postRoundOneCandidates
    .sort((a, b) => b.prRounds - a.prRounds || b.round - a.round)
    .slice(0, 5)
    .map(({ prNumber, path, summary, url, round }) => ({
      prNumber,
      path,
      summary,
      url,
      round,
    }));

  const postRoundOnePct = pct(totalPostRoundOne, totalThreads);

  return {
    repository,
    generatedAt: new Date().toISOString(),
    prsAnalyzed: summaries.length,
    maxRoundsThreshold: config.max_rounds,
    maxThreadRepliesThreshold: config.max_thread_replies,
    averageRounds: avgRounds,
    medianRounds: percentile(roundsList, 50),
    p90Rounds: percentile(roundsList, 90),
    maxRoundsObserved: roundsList[roundsList.length - 1] ?? 0,
    pingPongPrCount: pingPongPrs.length,
    pingPongRatePct: pct(pingPongPrs.length, summaries.length),
    averageDaysOpen: avgDays,
    totalThreads,
    postRoundOnePct,
    scopeCreepPct: pct(totalScopeCreep, totalThreads),
    nonBlockingPct: pct(totalNonBlocking, totalThreads),
    pingPongThreadPct: pct(totalPingPongThreads, totalThreads),
    aiBotThreadPct: pct(totalAiBotThreads, totalThreads),
    samplePostRoundOneThreads,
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

  const replyLabel = `${report.maxThreadRepliesThreshold}+ reply threads`.padEnd(20);
  const lines: string[] = [
    "",
    `${c.bold}pr-truce audit${c.reset}  ${c.dim}${report.repository} · ${report.prsAnalyzed} PRs · threshold >${report.maxRoundsThreshold} rounds${c.reset}`,
    `${c.dim}${"─".repeat(72)}${c.reset}`,
    "",
    `${c.bold}Summary${c.reset}`,
    `  Avg rounds / PR   : ${c.bold}${report.averageRounds}${c.reset}   (P50: ${report.medianRounds} · P90: ${report.p90Rounds} · Max: ${c.red}${report.maxRoundsObserved}${c.reset})`,
    `  Ping-pong PRs     : ${healthColor}${c.bold}${report.pingPongPrCount}/${report.prsAnalyzed} (${report.pingPongRatePct}%)${c.reset} exceeded ${report.maxRoundsThreshold} rounds`,
    `  Avg PR lifetime   : ${c.bold}${report.averageDaysOpen} days${c.reset}   (${report.totalThreads} review threads)`,
    "",
    `${c.bold}Root-Cause Breakdown${c.reset}`,
    `  Opened after Round 1  ${c.yellow}${bar(report.postRoundOnePct)}${c.reset}  ${report.postRoundOnePct.toFixed(1).padStart(5)}%`,
    `  Non-blocking / nits   ${c.cyan}${bar(report.nonBlockingPct)}${c.reset}  ${report.nonBlockingPct.toFixed(1).padStart(5)}%`,
    `  ${replyLabel}  ${c.red}${bar(report.pingPongThreadPct)}${c.reset}  ${report.pingPongThreadPct.toFixed(1).padStart(5)}%`,
    `  AI bot threads        ${c.dim}${bar(report.aiBotThreadPct)}${c.reset}  ${report.aiBotThreadPct.toFixed(1).padStart(5)}%`,
    "",
  ];

  if (report.worstOffenders.length > 0) {
    lines.push(`${c.bold}Longest Review Loops (Top ${report.worstOffenders.length})${c.reset}`);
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
    `${c.dim}Next: run \`npx pr-truce init\` to add a minimal PR summary comment (no forced checks by default).${c.reset}`,
  );
  lines.push("");

  return lines.join("\n");
}

export function renderAuditMarkdown(report: AuditReport): string {
  const lines: string[] = [
    `# PR Truce Audit — \`${report.repository}\``,
    "",
    `Analyzed **${report.prsAnalyzed}** PRs (threshold: **>${report.maxRoundsThreshold} rounds**).`,
    "",
    "## Summary",
    "",
    "| Metric | Value |",
    "| :--- | :--- |",
    `| Average review rounds | **${report.averageRounds}** (P50 ${report.medianRounds} · P90 ${report.p90Rounds} · Max **${report.maxRoundsObserved}**) |`,
    `| PRs exceeding ${report.maxRoundsThreshold} rounds | **${report.pingPongPrCount} / ${report.prsAnalyzed} (${report.pingPongRatePct}%)** |`,
    `| Average time open | **${report.averageDaysOpen} days** |`,
    `| Opened after Round 1 | **${report.postRoundOnePct}%** |`,
    `| Non-blocking / nit threads | **${report.nonBlockingPct}%** |`,
    `| ${report.maxThreadRepliesThreshold}+ reply ping-pong threads | **${report.pingPongThreadPct}%** |`,
    `| AI bot review threads | **${report.aiBotThreadPct}%** |`,
    "",
  ];

  if (report.worstOffenders.length > 0) {
    lines.push("## Longest Review Loops");
    lines.push("");
    lines.push("| PR | Rounds | Days Open | Comments | Round 2+ Threads |");
    lines.push("| :--- | :---: | :---: | :---: | :---: |");
    for (const pr of report.worstOffenders) {
      lines.push(
        `| [#${pr.number} ${pr.title}](${pr.url}) | **${pr.rounds}** | ${pr.daysOpen}d | ${pr.totalComments} | ${pr.postRoundOneThreads} |`,
      );
    }
    lines.push("");
  }

  if (report.samplePostRoundOneThreads.length > 0) {
    lines.push("## Sample Threads Opened After Round 1");
    lines.push("");
    for (const sample of report.samplePostRoundOneThreads) {
      const ref = sample.url
        ? `[PR #${sample.prNumber} (\`${sample.path}\`)](${sample.url})`
        : `PR #${sample.prNumber} (\`${sample.path}\`)`;
      lines.push(`- ${ref} (Round ${sample.round}): ${sample.summary}`);
    }
    lines.push("");
  }

  lines.push("_Generated by [pr-truce](https://github.com/LL333111/pr-truce)_");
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
 * Renders a flat, minimalist SVG audit card for READMEs, Slack, or team retros.
 */
export function renderAuditSvg(report: AuditReport, options: AuditSvgOptions = {}): string {
  const isLight = options.theme === "light";
  const palette = isLight
    ? {
        bg: "#ffffff",
        cardBg: "#fafafa",
        border: "#e4e4e7",
        text: "#18181b",
        muted: "#71717a",
        track: "#f4f4f5",
        barPrimary: "#18181b",
        barMuted: "#71717a",
        red: "#dc2626",
        redBg: "#fef2f2",
        amber: "#b45309",
        amberBg: "#fffbeb",
        green: "#15803d",
        greenBg: "#f0fdf4",
      }
    : {
        bg: "#0a0a0b",
        cardBg: "#111113",
        border: "#27272a",
        text: "#f4f4f5",
        muted: "#a1a1aa",
        track: "#18181b",
        barPrimary: "#e4e4e7",
        barMuted: "#71717a",
        red: "#f87171",
        redBg: "#2a1215",
        amber: "#fbbf24",
        amberBg: "#261c0b",
        green: "#22c55e",
        greenBg: "#0d2617",
      };

  const offenders = report.worstOffenders.slice(0, 4);
  const offendersHeight = offenders.length > 0 ? 48 + offenders.length * 32 : 0;
  const width = 840;
  const height = 338 + offendersHeight;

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
      ? "high ping-pong"
      : report.pingPongRatePct >= 10
        ? "moderate looping"
        : "healthy";

  const breakdownRows = [
    { label: "Opened after Round 1", pct: report.postRoundOnePct, color: palette.amber },
    { label: "Non-blocking / nits", pct: report.nonBlockingPct, color: palette.barPrimary },
    { label: `${report.maxThreadRepliesThreshold}+ reply threads`, pct: report.pingPongThreadPct, color: palette.red },
    { label: "AI bot threads", pct: report.aiBotThreadPct, color: palette.barMuted },
  ];

  const barMaxWidth = 430;
  const breakdownSvg = breakdownRows
    .map((row, idx) => {
      const y = 212 + idx * 26;
      const fillW = Math.max(row.pct > 0 ? 3 : 0, Math.round((Math.min(100, row.pct) / 100) * barMaxWidth));
      return `
    <text x="44" y="${y + 11}" fill="${palette.text}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(row.label)}</text>
    <rect x="228" y="${y + 2}" width="${barMaxWidth}" height="10" rx="2" fill="${palette.track}" />
    <rect x="228" y="${y + 2}" width="${fillW}" height="10" rx="2" fill="${row.color}" />
    <text x="796" y="${y + 11}" text-anchor="end" fill="${palette.muted}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${row.pct.toFixed(1)}%</text>`;
    })
    .join("");

  const offendersSvg =
    offenders.length > 0
      ? `
  <text x="32" y="350" fill="${palette.muted}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">LONGEST REVIEW LOOPS</text>
  <rect x="32" y="360" width="776" height="${offenders.length * 32 + 12}" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
  ${offenders
    .map((pr, idx) => {
      const y = 384 + idx * 32;
      const isOver = pr.rounds > report.maxRoundsThreshold;
      const roundFg = isOver ? palette.red : palette.green;
      const roundText = `${pr.rounds} ${pr.rounds === 1 ? "round" : "rounds"}`;
      const meta = `${pr.daysOpen}d · ${pr.totalComments} comments`;
      return `
  <text x="48" y="${y}" fill="${palette.muted}" font-size="12.5" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">#${pr.number}</text>
  <text x="112" y="${y}" fill="${roundFg}" font-size="12.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(roundText)}</text>
  <text x="206" y="${y}" fill="${palette.text}" font-size="12.5">${escapeXml(truncateText(pr.title, 48))}</text>
  <text x="792" y="${y}" text-anchor="end" fill="${palette.muted}" font-size="12" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${escapeXml(meta)}</text>`;
    })
    .join("")}`
      : "";

  const footerY = height - 16;
  const repoLabel = escapeXml(truncateText(report.repository, 42));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="pr-truce audit report for ${repoLabel}">
  <g font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif">
    <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8" fill="${palette.bg}" stroke="${palette.border}" />

    <!-- Header -->
    <text x="32" y="38" fill="${palette.text}" font-size="17" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">pr-truce audit</text>
    <text x="184" y="38" fill="${palette.muted}" font-size="13" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${repoLabel}</text>
    <text x="32" y="57" fill="${palette.muted}" font-size="12" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.prsAnalyzed} PRs analyzed · threshold &gt;${report.maxRoundsThreshold} rounds</text>

    <!-- Status tag -->
    <rect x="668" y="24" width="140" height="24" rx="4" fill="${rateBg}" stroke="${palette.border}" />
    <text x="738" y="40" text-anchor="middle" fill="${rateColor}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${healthLabel}</text>

    <line x1="32" y1="72" x2="808" y2="72" stroke="${palette.border}" />

    <!-- 4 KPI boxes -->
    <g transform="translate(32, 86)">
      <rect x="0" y="0" width="184" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="14" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">AVG ROUNDS</text>
      <text x="14" y="50" fill="${palette.text}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.averageRounds}</text>
      <text x="14" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">p50:${report.medianRounds} p90:${report.p90Rounds} max:${report.maxRoundsObserved}</text>

      <rect x="197" y="0" width="184" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="211" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">OVER ${report.maxRoundsThreshold} ROUNDS</text>
      <text x="211" y="50" fill="${rateColor}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.pingPongRatePct}%</text>
      <text x="211" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.pingPongPrCount} of ${report.prsAnalyzed} PRs</text>

      <rect x="394" y="0" width="184" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="408" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">AVG TIME OPEN</text>
      <text x="408" y="50" fill="${palette.text}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.averageDaysOpen}d</text>
      <text x="408" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.totalThreads} review threads</text>

      <rect x="591" y="0" width="185" height="78" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />
      <text x="605" y="22" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">POST-R1 THREADS</text>
      <text x="605" y="50" fill="${palette.amber}" font-size="24" font-weight="700" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">${report.postRoundOnePct}%</text>
      <text x="605" y="67" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">opened after Round 1</text>
    </g>

    <!-- Root-Cause Breakdown -->
    <text x="32" y="190" fill="${palette.muted}" font-size="11.5" font-weight="600" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">ROOT-CAUSE BREAKDOWN</text>
    <rect x="32" y="200" width="776" height="122" rx="6" fill="${palette.cardBg}" stroke="${palette.border}" />${breakdownSvg}
    ${offendersSvg}

    <!-- Footer -->
    <text x="32" y="${footerY}" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">$ npx pr-truce audit ${repoLabel} --format svg</text>
    <text x="808" y="${footerY}" text-anchor="end" fill="${palette.muted}" font-size="11" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">github.com/LL333111/pr-truce</text>
  </g>
</svg>`;
}
