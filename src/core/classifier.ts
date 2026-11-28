import type { ReviewThread, Severity, ThreadComment, TruceConfig } from "./types.js";

export interface ClassificationResult {
  severity: Severity;
  label: string | null;
  reason: string;
  isBotOrigin: boolean;
  isDeferred: boolean;
  suppressedByAiCap: boolean;
  summary: string;
}

const SLASH_BLOCKING_RE = /(?:^|\s)\/blocking(?:\s|$)/i;
const SLASH_NON_BLOCKING_RE = /(?:^|\s)\/non-blocking(?:\s|$)/i;
const SLASH_DEFER_RE = /(?:^|\s)\/defer(?:\s|$)/i;

// Conventional comments: `label (decorations): subject`, `**label:** subject`, or numbered `11. Nit — subject`
const CONVENTIONAL_RE =
  /^\s*(?:[*_`>\-\s]*)(?:\d+\.\s+)?([a-zA-Z][a-zA-Z0-9_-]{1,20})(?:\s*\(([^)]+)\))?\s*(?:\*\*|\*)?\s*[:\-—–]\s*(.+)/;

// Bracket style: `[nit] ...`, `[blocking] ...`, `[P1] ...`, `[P2] ...`, `1. [P1] ...`
const BRACKET_RE = /^\s*(?:[*_`>\-\s]*)(?:\d+\.\s+)?\[([^\]]{2,30})\]\s*[:\-—–]?\s*(.+)/;

// Common AI reviewer badges (CodeRabbit, Cursor Bugbot, Qodo, etc.)
const AI_CRITICAL_BADGE_RE =
  /(?:potential issue|critical|security|vulnerability|bug|error|race condition|data loss|🔴|🚨)/i;
const AI_NIT_BADGE_RE =
  /(?:nitpick|refactor suggestion|style|optional|minor|trivial|documentation|🧹|🛠️|💡|ℹ️)/i;

export function isKnownBot(login: string, isBotFlag: boolean, config: TruceConfig): boolean {
  if (isBotFlag) return true;
  const lower = login.toLowerCase();
  if (lower.endsWith("[bot]")) return true;
  return config.ai_bot_policy.known_bots.some((bot) => bot.toLowerCase() === lower);
}

export function extractSummary(body: string, maxLen = 88): string {
  const lines = body
    .split(/\r?\n/)
    .map((line) => line.replace(/^>+\s?/, "").trim())
    .filter((line) => line.length > 0 && !line.startsWith("<!--") && !line.startsWith("```"));

  const firstLine = (lines[0] ?? "(empty comment)")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (firstLine.length <= maxLen) return firstLine;
  return `${firstLine.slice(0, maxLen - 1).trimEnd()}…`;
}

function parseExplicitDecorations(text: string): "blocking" | "non_blocking" | null {
  const lower = text.toLowerCase();
  // Check non-blocking BEFORE blocking because "non-blocking" contains "blocking"
  if (
    lower.includes("non-blocking") ||
    lower.includes("nonblocking") ||
    lower.includes("non blocking") ||
    lower.includes("optional") ||
    lower.includes("if-minor") ||
    lower.includes("nit")
  ) {
    return "non_blocking";
  }
  if (lower.includes("blocking") || lower.includes("blocker") || lower.includes("must-fix")) {
    return "blocking";
  }
  return null;
}

function findLastSlashOverride(comments: ThreadComment[]): {
  override: Severity | null;
  isDeferred: boolean;
} {
  let override: Severity | null = null;
  let isDeferred = false;

  for (const comment of comments) {
    const body = comment.body ?? "";
    if (SLASH_DEFER_RE.test(body)) {
      isDeferred = true;
      override = "non_blocking";
    } else if (SLASH_NON_BLOCKING_RE.test(body)) {
      override = "non_blocking";
    } else if (SLASH_BLOCKING_RE.test(body)) {
      override = "blocking";
    }
  }

  return { override, isDeferred };
}

export function classifyThread(
  thread: ReviewThread,
  originRound: number,
  config: TruceConfig,
): ClassificationResult {
  const root = thread.comments[0];
  if (!root) {
    return {
      severity: "non_blocking",
      label: null,
      reason: "Empty thread",
      isBotOrigin: false,
      isDeferred: false,
      suppressedByAiCap: false,
      summary: "(empty thread)",
    };
  }

  const isBotOrigin = isKnownBot(root.authorLogin, root.authorIsBot, config);
  const summary = extractSummary(root.body);

  // 1. Explicit slash command override anywhere in the thread takes highest precedence
  const { override, isDeferred } = findLastSlashOverride(thread.comments);
  if (override) {
    return {
      severity: override,
      label: isDeferred ? "deferred" : override,
      reason: isDeferred
        ? "Deferred to follow-up issue via /defer"
        : `Explicit /${override === "blocking" ? "blocking" : "non-blocking"} override`,
      isBotOrigin,
      isDeferred,
      suppressedByAiCap: false,
      summary,
    };
  }

  const blockingSet = new Set(config.classification.blocking_prefixes.map((s) => s.toLowerCase()));
  const nonBlockingSet = new Set(
    config.classification.non_blocking_prefixes.map((s) => s.toLowerCase()),
  );

  // 2. Check inline global decoration anywhere in first line, e.g. `(non-blocking)`
  const firstLine = root.body.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
  let severity: Severity | null = null;
  let label: string | null = null;
  let reason = "";

  // Try Conventional Comment syntax first
  const convMatch = firstLine.match(CONVENTIONAL_RE);
  if (convMatch) {
    const rawLabel = (convMatch[1] ?? "").toLowerCase();
    const rawDecorations = convMatch[2] ?? "";
    const decSeverity = rawDecorations ? parseExplicitDecorations(rawDecorations) : null;

    if (decSeverity) {
      severity = decSeverity;
      label = `${rawLabel} (${rawDecorations.trim()})`;
      reason = `Conventional comment decoration (${rawDecorations.trim()})`;
    } else if (nonBlockingSet.has(rawLabel)) {
      severity = "non_blocking";
      label = rawLabel;
      reason = `Non-blocking prefix '${rawLabel}:'`;
    } else if (blockingSet.has(rawLabel)) {
      severity = "blocking";
      label = rawLabel;
      reason = `Blocking prefix '${rawLabel}:'`;
    }
  }

  // Try [nit] / [blocking] bracket syntax
  if (!severity) {
    const bracketMatch = firstLine.match(BRACKET_RE);
    if (bracketMatch) {
      const tag = (bracketMatch[1] ?? "").trim().toLowerCase();
      const tagDec = parseExplicitDecorations(tag);
      if (tagDec) {
        severity = tagDec;
        label = tag;
        reason = `Bracket tag '[${tag}]'`;
      } else if (nonBlockingSet.has(tag)) {
        severity = "non_blocking";
        label = tag;
        reason = `Bracket tag '[${tag}]'`;
      } else if (blockingSet.has(tag)) {
        severity = "blocking";
        label = tag;
        reason = `Bracket tag '[${tag}]'`;
      }
    }
  }

  // Check standalone parenthetical or informal phrases in the body
  if (!severity) {
    const bodyLower = root.body.toLowerCase();
    if (
      /\(non-?blocking\)/i.test(root.body) ||
      /\bfeel free to ignore\b/i.test(bodyLower) ||
      /\boptional\b/i.test(firstLine)
    ) {
      severity = "non_blocking";
      label = "non-blocking";
      reason = "Explicitly marked non-blocking/optional";
    } else if (/\(blocking\)/i.test(root.body) || /\bmust fix\b/i.test(bodyLower)) {
      severity = "blocking";
      label = "blocking";
      reason = "Explicitly marked blocking/must-fix";
    }
  }

  // 3. AI Bot Policy handling
  if (isBotOrigin && config.ai_bot_policy.enabled) {
    const looksCritical = AI_CRITICAL_BADGE_RE.test(root.body);
    const looksNit = AI_NIT_BADGE_RE.test(root.body);

    if (originRound > config.ai_bot_policy.max_rounds && !looksCritical) {
      return {
        severity: "non_blocking",
        label: label ?? "ai-capped",
        reason: `AI reviewer exceeded max_rounds (${config.ai_bot_policy.max_rounds})`,
        isBotOrigin: true,
        isDeferred: false,
        suppressedByAiCap: true,
        summary,
      };
    }

    if (config.ai_bot_policy.downgrade_nits && (looksNit || (!looksCritical && severity !== "blocking"))) {
      return {
        severity: "non_blocking",
        label: label ?? "ai-nit",
        reason: "AI reviewer non-critical suggestion downgraded by ai_bot_policy",
        isBotOrigin: true,
        isDeferred: false,
        suppressedByAiCap: false,
        summary,
      };
    }

    if (looksCritical && !severity) {
      severity = "blocking";
      label = "ai-issue";
      reason = "AI reviewer flagged potential bug/security issue";
    }
  }

  // 4. Fallback for unlabeled human comments
  if (!severity) {
    const mode = config.classification.unlabeled_mode;
    if (mode === "blocking") {
      severity = "blocking";
      reason = "Unlabeled comment (default policy: blocking)";
    } else if (mode === "non_blocking") {
      severity = "non_blocking";
      reason = "Unlabeled comment (default policy: non_blocking)";
    } else {
      // review_state mode: REQUEST_CHANGES -> blocking; COMMENTED / APPROVED -> non_blocking
      if (root.reviewState === "CHANGES_REQUESTED") {
        severity = "blocking";
        reason = "Submitted under REQUEST_CHANGES review";
      } else if (root.reviewState === "COMMENTED" || root.reviewState === "APPROVED") {
        severity = "non_blocking";
        reason = `Submitted under ${root.reviewState} review`;
      } else {
        // When reviewState is unavailable (e.g., standalone comment), default conservatively to blocking
        severity = "blocking";
        reason = "Unlabeled review thread";
      }
    }
  }

  return {
    severity,
    label,
    reason,
    isBotOrigin,
    isDeferred: false,
    suppressedByAiCap: false,
    summary,
  };
}
