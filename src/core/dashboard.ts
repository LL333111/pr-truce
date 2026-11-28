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
      return `📝 **Draft** (${mentions})`;
    case "ready":
      return `✅ **Ready to Merge** (${mentions})`;
    case "author":
      return `👉 **Waiting on Author:** ${mentions} — _${reason}_`;
    case "reviewer":
      return `👀 **Waiting on Reviewer:** ${mentions} — _${reason}_`;
  }
}

export function renderDashboard(state: ConvergenceState, config: TruceConfig): string {
  const lines: string[] = [DASHBOARD_MARKER];

  const roundText =
    state.currentRound === 0
      ? `Round 0 / ${state.maxRounds}`
      : `Round ${state.currentRound} / ${state.maxRounds}`;

  const statusBadge = state.circuitBreaker.tripped
    ? "🚨 CIRCUIT BREAKER TRIPPED"
    : state.gate.passed
      ? "🟢 GATE PASSING"
      : `🔴 ${state.unresolvedBlocking.length} BLOCKING LEFT`;

  lines.push(`## 🛡️ PR Truce — ${roundText} · ${statusBadge}`);
  lines.push("");
  lines.push(
    `${formatAttention(state)}  \n**Gate (\`${state.gate.checkName}\`):** ${state.gate.title}`,
  );
  lines.push("");

  // Circuit Breaker Banner
  if (state.circuitBreaker.tripped) {
    lines.push("> [!WARNING]");
    lines.push("> **Review Circuit Breaker Tripped — Stop typing, switch to sync!**");
    for (const reason of state.circuitBreaker.reasons) {
      lines.push(`> - ${reason}`);
    }
    lines.push(">");
    lines.push("> **Next step (pick one):**");
    lines.push("> 1. Jump on a **5-minute voice huddle**, align, and post `/sync-resolved <decision>` here.");
    lines.push("> 2. **Take the wheel:** Reviewer pushes a direct commit to this PR branch instead of describing more tweaks.");
    lines.push("> 3. Reply `/defer` on any non-essential thread to move it into a tracked follow-up issue.");
    if (config.circuit_breaker.escalate_to.length > 0) {
      const pings = config.circuit_breaker.escalate_to
        .map((h) => (h.startsWith("@") ? h : `@${h}`))
        .join(" ");
      lines.push(`> 4. Escalation contact: ${pings}`);
    }
    lines.push("");
  } else if (state.circuitBreaker.clearedBySync) {
    const noteSuffix = state.circuitBreaker.syncNote ? `: _${state.circuitBreaker.syncNote}_` : "";
    lines.push(`> 🕊️ **Circuit breaker cleared via \`/sync-resolved\`**${noteSuffix}`);
    lines.push("");
  }

  // Locked Review Contract (Round 1 Blocking Items)
  if (state.lockedContractItems.length > 0) {
    const done = state.lockedContractItems.filter((t) => t.thread.isResolved).length;
    lines.push(
      `### 🔒 Locked Review Contract (Round ${config.lock_contract_round}) — ${done}/${state.lockedContractItems.length} done`,
    );
    for (const item of state.lockedContractItems) {
      const box = item.thread.isResolved ? "[x]" : "[ ]";
      const tag = item.label ? `**\`${item.label}\`** ` : "";
      const pingPong = item.isPingPongThread ? ` _(🔥 ${item.replyCount} replies)_` : "";
      lines.push(`- ${box} ${tag}${formatSummaryText(item)} — ${formatLocation(item)}${pingPong}`);
    }
    lines.push("");
  }

  // Additional Unresolved Blocking Items (Round 2+)
  const laterBlocking = state.unresolvedBlocking.filter((t) => !t.isLockedContractItem);
  if (laterBlocking.length > 0) {
    lines.push(`### 🔴 Blocking Items Added in Round 2+ (${laterBlocking.length})`);
    for (const item of laterBlocking) {
      const tag = item.label ? `**\`${item.label}\`** ` : "";
      const creep = item.isScopeCreep ? " ⚠️ _possible scope creep — consider `/defer`_" : "";
      lines.push(
        `- [ ] ${tag}${formatSummaryText(item)} — ${formatLocation(item)} (Round ${item.originRound})${creep}`,
      );
    }
    lines.push("");
  }

  // Scope Creep Warning (non-blocking or blocking threads opened after Round 1)
  const nonBlockingCreep = state.scopeCreepThreads.filter((t) => t.severity === "non_blocking");
  if (nonBlockingCreep.length > 0) {
    lines.push(`### ⚠️ New in Round 2+ (Non-Blocking Scope Creep — ${nonBlockingCreep.length})`);
    for (const item of nonBlockingCreep) {
      lines.push(
        `- ${formatSummaryText(item)} — ${formatLocation(item)} (Round ${item.originRound}) · reply \`/defer\` to create a follow-up issue`,
      );
    }
    lines.push("");
  }

  // Unresolved Non-Blocking / Nits (Collapsible so it stays ultra clean)
  if (state.unresolvedNonBlocking.length > 0) {
    lines.push(
      `<details><summary>⚪ Non-Blocking / Nits (${state.unresolvedNonBlocking.length}) — does not block merge</summary>`,
    );
    lines.push("");
    for (const item of state.unresolvedNonBlocking) {
      const badge = item.isBotOrigin ? "🤖 " : "";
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
      `_🤖 AI Bot Policy capped **${state.aiSuppressedThreads.length}** new non-critical AI comment(s) after Round ${config.ai_bot_policy.max_rounds}._`,
    );
    lines.push("");
  }

  // Quick command reference footer
  lines.push("<details><summary>⚡ Slash Commands</summary>");
  lines.push("");
  lines.push("| Command | Where | Effect |");
  lines.push("| :--- | :--- | :--- |");
  lines.push("| `/defer [title]` | Review thread reply | Converts thread into a tracked follow-up Issue and resolves it |");
  lines.push("| `/non-blocking` | Review thread reply | Downgrades thread to non-blocking (won't block gate) |");
  lines.push("| `/blocking` | Review thread reply | Marks thread as mandatory blocking |");
  lines.push("| `/sync-resolved [note]` | PR comment | Logs voice/huddle decision & clears circuit breaker |");
  lines.push("| `/truce` | PR comment | Refreshes this convergence dashboard |");
  lines.push("");
  lines.push("</details>");

  if (config.dashboard.show_footer) {
    lines.push("");
    lines.push(
      '<sub>🛡️ Powered by <a href="https://github.com/LL333111/pr-truce">PR Truce</a> · End 12-round PR ping-pong</sub>',
    );
  }

  return lines.join("\n");
}
