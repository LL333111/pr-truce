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

function formatAttention(state: ConvergenceState): string {
  const { waitingOn, actors, reason } = state.attention;
  const mentions = actors.length > 0 ? actors.map((a) => `\`@${a}\``).join(", ") : "unassigned";

  switch (waitingOn) {
    case "draft":
      return `**Draft** (${mentions})`;
    case "ready":
      return `**Ready to merge** (${mentions})`;
    case "author":
      return `**Waiting on author:** ${mentions} — _${reason}_`;
    case "reviewer":
      return `**Waiting on reviewer:** ${mentions} — _${reason}_`;
  }
}

export function renderDashboard(state: ConvergenceState, config: TruceConfig): string {
  const lines: string[] = [DASHBOARD_MARKER];

  const roundText = `Round ${state.currentRound}/${state.maxRounds}`;

  const statusLabel = state.circuitBreaker.tripped
    ? "Circuit breaker tripped"
    : state.gate.passed
      ? "Gate passing"
      : `${state.unresolvedBlocking.length} blocking left`;

  lines.push(`### PR Truce · ${roundText} · ${statusLabel}`);
  lines.push("");
  lines.push(
    `${formatAttention(state)}  \n**Gate (\`${state.gate.checkName}\`):** ${state.gate.title}`,
  );
  lines.push("");

  // Circuit Breaker Banner
  if (state.circuitBreaker.tripped) {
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
  } else if (state.circuitBreaker.clearedBySync) {
    const noteSuffix = state.circuitBreaker.syncNote ? `: _${state.circuitBreaker.syncNote}_` : "";
    lines.push(`> Circuit breaker cleared via \`/sync-resolved\`${noteSuffix}`);
    lines.push("");
  }

  // Locked Review Contract (Round 1 Blocking Items)
  if (state.lockedContractItems.length > 0) {
    const done = state.lockedContractItems.filter((t) => t.thread.isResolved).length;
    lines.push(
      `#### Round ${config.lock_contract_round} contract (${done}/${state.lockedContractItems.length})`,
    );
    for (const item of state.lockedContractItems) {
      const box = item.thread.isResolved ? "[x]" : "[ ]";
      const tag = item.label ? `\`${item.label}\` ` : "";
      const pingPong = item.isPingPongThread ? ` _(${item.replyCount} replies)_` : "";
      lines.push(`- ${box} ${tag}${formatSummaryText(item)} — ${formatLocation(item)}${pingPong}`);
    }
    lines.push("");
  }

  // Additional Unresolved Blocking Items (Round 2+)
  const laterBlocking = state.unresolvedBlocking.filter((t) => !t.isLockedContractItem);
  if (laterBlocking.length > 0) {
    lines.push(`#### Blocking added in Round 2+ (${laterBlocking.length})`);
    for (const item of laterBlocking) {
      const tag = item.label ? `\`${item.label}\` ` : "";
      const creep = item.isScopeCreep ? " _(scope creep — consider `/defer`)_" : "";
      lines.push(
        `- [ ] ${tag}${formatSummaryText(item)} — ${formatLocation(item)} (Round ${item.originRound})${creep}`,
      );
    }
    lines.push("");
  }

  // Scope Creep Warning (non-blocking threads opened after Round 1)
  const nonBlockingCreep = state.scopeCreepThreads.filter((t) => t.severity === "non_blocking");
  if (nonBlockingCreep.length > 0) {
    lines.push(`#### New in Round 2+ — non-blocking scope creep (${nonBlockingCreep.length})`);
    for (const item of nonBlockingCreep) {
      lines.push(
        `- ${formatSummaryText(item)} — ${formatLocation(item)} (Round ${item.originRound}) · reply \`/defer\` to open a follow-up issue`,
      );
    }
    lines.push("");
  }

  // Unresolved Non-Blocking / Nits (Collapsible so it stays ultra clean)
  if (state.unresolvedNonBlocking.length > 0) {
    lines.push(
      `<details><summary>Non-blocking / nits (${state.unresolvedNonBlocking.length}) — ignored by gate</summary>`,
    );
    lines.push("");
    for (const item of state.unresolvedNonBlocking) {
      const badge = item.isBotOrigin ? "`bot` " : "";
      const tag = item.label ? `\`${item.label}\` ` : "";
      lines.push(`- ${badge}${tag}${formatSummaryText(item)} — ${formatLocation(item)}`);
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

  // Quick command reference footer
  lines.push("<details><summary>Commands</summary>");
  lines.push("");
  lines.push("| Command | Where | Effect |");
  lines.push("| :--- | :--- | :--- |");
  lines.push("| `/defer [title]` | Review thread reply | Creates a follow-up issue and clears thread from gate |");
  lines.push("| `/non-blocking` | Review thread reply | Downgrades thread to non-blocking |");
  lines.push("| `/blocking` | Review thread reply | Marks thread as mandatory blocking |");
  lines.push("| `/sync-resolved [note]` | PR comment | Logs sync decision and clears circuit breaker |");
  lines.push("| `/truce` | PR comment | Refreshes this status comment |");
  lines.push("");
  lines.push("</details>");

  if (config.dashboard.show_footer) {
    lines.push("");
    lines.push('<sub>Generated by <a href="https://github.com/LL333111/pr-truce">pr-truce</a></sub>');
  }

  return lines.join("\n");
}
