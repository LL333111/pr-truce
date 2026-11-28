import type { ClassifiedThread, ConvergenceState, TruceConfig } from "./types.js";

export const DASHBOARD_MARKER = "<!-- pr-truce:dashboard -->";

function formatSummaryText(ct: ClassifiedThread): string {
  if (!ct.label) return ct.summary;
  // Strip duplicated leading conventional/bracket prefix so badge + text reads cleanly
  const stripped = ct.summary
    .replace(/^(?:\[[^\]]+\]\s*[:\-]?\s*|[a-zA-Z][a-zA-Z0-9_-]{1,20}(?:\s*\([^)]+\))?\s*[:\-]\s*)/, "")
    .trim();
  return stripped.length > 0 ? stripped : ct.summary;
}

function formatLocation(ct: ClassifiedThread): string {
  const loc = ct.thread.line ? `\`${ct.thread.path}:${ct.thread.line}\`` : `\`${ct.thread.path}\``;
  return ct.url ? `[${loc}](${ct.url})` : loc;
}

function formatActorList(actors: string[]): string {
  return actors.length > 0 ? actors.map((a) => `\`@${a}\``).join(", ") : "**TBD**";
}

function formatUtcTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

function formatHeaderStatus(state: ConvergenceState, config: TruceConfig): string {
  if (state.attention.waitingOn === "draft") {
    return "### PR Truce · Draft";
  }
  if (!state.completeness.complete) {
    return "### PR Truce · Incomplete data";
  }
  if (state.currentRound === 0) {
    return "### PR Truce · Waiting for initial review";
  }

  const roundText = `Round ${state.currentRound}/${state.maxRounds}`;
  if (config.circuit_breaker.enabled && state.circuitBreaker.tripped) {
    return `### PR Truce · ${roundText} · Sync recommended`;
  }
  if (state.unresolvedBlocking.length > 0) {
    return `### PR Truce · ${roundText} · ${state.unresolvedBlocking.length} blocking left`;
  }
  if (state.unresolvedNeedsTriage.length > 0) {
    return `### PR Truce · ${roundText} · ${state.unresolvedNeedsTriage.length} to confirm`;
  }
  if (state.attention.waitingOn === "ready") {
    return `### PR Truce · ${roundText} · Ready to merge`;
  }
  return `### PR Truce · ${roundText} · Waiting on reviewer`;
}

function formatNextLine(state: ConvergenceState): string {
  const { waitingOn, actors, nextActors, reason } = state.attention;
  const mentions = formatActorList(actors);

  switch (waitingOn) {
    case "draft":
      return `**Next:** Draft (${mentions}) — _Mark ready for review when you want reviewers notified_`;
    case "ready":
      return `**Next:** Ready to merge (${mentions}) — _${reason}_`;
    case "author": {
      const handoff =
        nextActors && nextActors.length > 0
          ? `; then ${formatActorList(nextActors)} re-reviews`
          : "";
      return `**Next:** Waiting on author (${mentions}) — _${reason}${handoff}_`;
    }
    case "reviewer":
      return `**Next:** Waiting on reviewer (${mentions}) — _${reason}_`;
  }
}

export function renderDashboard(state: ConvergenceState, config: TruceConfig): string {
  const lines: string[] = [DASHBOARD_MARKER];

  lines.push(formatHeaderStatus(state, config));
  lines.push("");

  const metaLines: string[] = [formatNextLine(state)];
  if (config.mode === "gate") {
    metaLines.push(`**Gate (\`${state.gate.checkName}\`):** ${state.gate.title}`);
  }
  lines.push(metaLines.join("  \n"));
  lines.push("");

  // Incomplete snapshot warning
  if (!state.completeness.complete) {
    lines.push("> [!WARNING]");
    lines.push(
      `> **Partial PR snapshot** — truncated section(s): \`${state.completeness.truncatedSections.join(", ")}\`. Some comments or rounds may be missing. Comment \`/truce\` to retry.`,
    );
    lines.push("");
  }

  // Optional Circuit Breaker Banner (only when circuit_breaker.enabled is true)
  if (config.circuit_breaker.enabled && state.circuitBreaker.tripped) {
    lines.push("> [!WARNING]");
    lines.push("> **Review circuit breaker tripped — switch from async comments to sync.**");
    for (const reason of state.circuitBreaker.reasons) {
      lines.push(`> - ${reason}`);
    }
    lines.push(">");
    lines.push("> Next step (pick one):");
    lines.push("> 1. Run a 5-minute call, align, and post `/sync-resolved <decision>` here.");
    lines.push("> 2. Reviewer pushes a direct commit to this branch instead of requesting another round.");
    lines.push("> 3. Reply `/defer` on non-essential threads to track them as follow-up issues.");
    if (config.circuit_breaker.escalate_to.length > 0) {
      const pings = config.circuit_breaker.escalate_to
        .map((h) => (h.startsWith("@") ? h : `@${h}`))
        .join(" ");
      lines.push(`> 4. Escalation: ${pings}`);
    }
    lines.push("");
  } else if (config.circuit_breaker.enabled && state.circuitBreaker.clearedBySync) {
    const noteSuffix = state.circuitBreaker.syncNote ? `: _${state.circuitBreaker.syncNote}_` : "";
    lines.push(`> Circuit breaker cleared via \`/sync-resolved\`${noteSuffix}`);
    lines.push("");
  }

  // First-screen Must-Fix Checklist (all unresolved blocking items across all rounds)
  if (state.unresolvedBlocking.length > 0) {
    lines.push(`#### Must fix (${state.unresolvedBlocking.length})`);
    for (const item of state.unresolvedBlocking) {
      const tag = item.label ? `\`${item.label}\` ` : "";
      const roundBadge = item.originRound > 1 ? ` _(Round ${item.originRound})_` : "";
      const pingPong = item.isPingPongThread ? ` _(${item.replyCount} replies)_` : "";
      const deferNote = item.deferPending ? " _(defer pending — retry `/defer`)_" : "";
      lines.push(
        `- [ ] ${tag}${formatSummaryText(item)} — ${formatLocation(item)}${roundBadge}${pingPong}${deferNote}`,
      );
    }
    lines.push("");
  }

  // First-screen Needs Confirmation list (unlabeled human COMMENTED threads — never silently hidden)
  if (state.unresolvedNeedsTriage.length > 0) {
    lines.push(`#### Needs confirmation (${state.unresolvedNeedsTriage.length})`);
    lines.push(
      "_Unlabeled review comments — reply `/blocking` or `/non-blocking` in the thread to confirm._",
    );
    for (const item of state.unresolvedNeedsTriage) {
      const roundBadge = item.originRound > 1 ? ` _(Round ${item.originRound})_` : "";
      const deferNote = item.deferPending ? " _(defer pending — retry `/defer`)_" : "";
      lines.push(
        `- [ ] ${formatSummaryText(item)} — ${formatLocation(item)}${roundBadge}${deferNote}`,
      );
    }
    lines.push("");
  }

  // Collapsed: Deferred to follow-up issues
  if (state.deferredThreads.length > 0) {
    lines.push(
      `<details><summary>Deferred to follow-up issues (${state.deferredThreads.length})</summary>`,
    );
    lines.push("");
    for (const item of state.deferredThreads) {
      const issueRef =
        item.deferredIssueNumber && item.deferredIssueUrl
          ? ` → [#${item.deferredIssueNumber}](${item.deferredIssueUrl})`
          : "";
      lines.push(`- [x] ${formatSummaryText(item)} — ${formatLocation(item)}${issueRef}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }

  // Collapsed: Non-blocking / nits
  if (state.unresolvedNonBlocking.length > 0) {
    lines.push(
      `<details><summary>Non-blocking / nits (${state.unresolvedNonBlocking.length})</summary>`,
    );
    lines.push("");
    for (const item of state.unresolvedNonBlocking) {
      const badge = item.isBotOrigin ? "`bot` " : "";
      const tag = item.label && item.label !== "non-blocking" ? `\`${item.label}\` ` : "";
      lines.push(`- ${badge}${tag}${formatSummaryText(item)} — ${formatLocation(item)}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }

  // Collapsed: Resolved threads
  if (state.resolvedThreads.length > 0) {
    lines.push(`<details><summary>Resolved (${state.resolvedThreads.length})</summary>`);
    lines.push("");
    for (const item of state.resolvedThreads) {
      const tag = item.label && item.label !== "non-blocking" ? `\`${item.label}\` ` : "";
      lines.push(`- [x] ${tag}${formatSummaryText(item)} — ${formatLocation(item)}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }

  // AI Bot Noise Suppression Notice
  if (state.aiSuppressedThreads.length > 0) {
    lines.push(
      `_AI bot policy capped **${state.aiSuppressedThreads.length}** non-critical bot comment(s) after Round ${config.ai_bot_policy.max_rounds}._`,
    );
    lines.push("");
  }

  // Freshness & Refresh Hint
  const completenessNote = state.completeness.complete
    ? "Data: complete"
    : `Data: partial (${state.completeness.truncatedSections.join(", ")})`;
  lines.push(
    `_Last checked: ${formatUtcTimestamp(state.checkedAt)} · ${completenessNote} · Comment \`/truce\` to refresh (resolving a thread alone does not re-trigger GitHub Actions)._`,
  );
  lines.push("");

  // Quick command reference footer
  lines.push("<details><summary>Commands</summary>");
  lines.push("");
  lines.push("| Command | Where | Effect |");
  lines.push("| :--- | :--- | :--- |");
  lines.push("| `/defer [title]` | Review thread reply | Creates a follow-up issue and marks thread deferred once confirmed |");
  lines.push("| `/non-blocking` | Review thread reply | Downgrades thread to non-blocking |");
  lines.push("| `/blocking` | Review thread reply | Marks thread as must-fix blocking |");
  if (config.circuit_breaker.enabled) {
    lines.push("| `/sync-resolved [note]` | PR comment | Logs sync decision and clears circuit breaker |");
  }
  lines.push("| `/truce` | PR comment | Refreshes this status comment |");
  lines.push("");
  lines.push("</details>");

  if (config.dashboard.show_footer) {
    lines.push("");
    lines.push('<sub>Generated by <a href="https://github.com/LL333111/pr-truce">pr-truce</a></sub>');
  }

  return lines.join("\n");
}
