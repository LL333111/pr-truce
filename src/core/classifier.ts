import type { DeferConfig, ReviewThread, Severity, ThreadComment, TruceConfig } from "./types.js";

export interface ClassificationResult {
  severity: Severity;
  label: string | null;
  reason: string;
  isBotOrigin: boolean;
  isDeferred: boolean;
  deferredIssueNumber?: number;
  deferredIssueUrl?: string;
  deferPending?: boolean;
  suppressedByAiCap: boolean;
  summary: string;
}

export const DEFER_ERROR_MARKER = "<!-- pr-truce:defer-error -->";
const DASHBOARD_COMMENT_MARKER = "<!-- pr-truce:dashboard -->";
const DEFER_RECEIPT_RE = /<!--\s*pr-truce:deferred\s+issue=#(\d+)\s+url=(\S+)\s*-->/g;
const MAINTAINER_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

export function isBotAccount(login: string, isBotFlag: boolean): boolean {
  return isBotFlag || login.toLowerCase().endsWith("[bot]");
}

export function normalizeBotLogin(login: string): string {
  return login.toLowerCase().replace(/\[bot\]$/, "");
}

export function formatDeferReceiptMarker(issueNumber: number, issueUrl: string): string {
  return `<!-- pr-truce:deferred issue=#${issueNumber} url=${issueUrl} -->`;
}

export function findDeferReceipt(comments: ThreadComment[]): {
  issueNumber: number;
  issueUrl: string;
  commentIndex: number;
} | null {
  let latest: { issueNumber: number; issueUrl: string; commentIndex: number } | null = null;
  for (let i = 0; i < comments.length; i += 1) {
    const comment = comments[i];
    if (!comment || !isBotAccount(comment.authorLogin, comment.authorIsBot)) continue;
    const body = comment.body ?? "";
    DEFER_RECEIPT_RE.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = DEFER_RECEIPT_RE.exec(body)) !== null) {
      const issueNumber = Number.parseInt(match[1] ?? "", 10);
      const issueUrl = match[2] ?? "";
      if (Number.isFinite(issueNumber) && issueUrl.length > 0) {
        latest = { issueNumber, issueUrl, commentIndex: i };
      }
    }
  }
  return latest;
}

export function isAuthorizedForSeverityOverride(params: {
  command: "blocking" | "non_blocking";
  requester: string;
  prAuthor?: string;
  threadAuthor: string;
  threadAuthorIsBot: boolean;
  authorAssociation?: string;
}): boolean {
  const requesterLower = params.requester.toLowerCase();
  const threadAuthorLower = params.threadAuthor.toLowerCase();
  const prAuthorLower = params.prAuthor?.toLowerCase();
  const isMaintainer = Boolean(
    params.authorAssociation && MAINTAINER_ASSOCIATIONS.has(params.authorAssociation.toUpperCase()),
  );
  const isThreadAuthor = requesterLower === threadAuthorLower;
  const isPrAuthor = Boolean(prAuthorLower && requesterLower === prAuthorLower);

  if (params.command === "blocking") {
    return isThreadAuthor || isMaintainer;
  }

  // /non-blocking: thread author can downgrade; PR author can downgrade bot threads;
  // other maintainers can downgrade human threads (but PR authors cannot self-downgrade human threads)
  if (isThreadAuthor) return true;
  if (params.threadAuthorIsBot) return isMaintainer || isPrAuthor;
  return isMaintainer && !isPrAuthor;
}

export function isAuthorizedToDefer(params: {
  requester: string;
  prAuthor: string;
  threadAuthor: string;
  threadAuthorIsBot: boolean;
  authorAssociation?: string;
  allowedAuthors: DeferConfig["allowed_authors"];
}): { allowed: boolean; reason: string } {
  const requesterLower = params.requester.toLowerCase();
  const prAuthorLower = params.prAuthor.toLowerCase();
  const threadAuthorLower = params.threadAuthor.toLowerCase();
  const isMaintainer = Boolean(
    params.authorAssociation && MAINTAINER_ASSOCIATIONS.has(params.authorAssociation.toUpperCase()),
  );

  if (params.allowedAuthors === "anyone") {
    return { allowed: true, reason: "Any participant may defer" };
  }

  if (params.allowedAuthors === "maintainer") {
    if (!isMaintainer) {
      return {
        allowed: false,
        reason: `Only repository maintainers/collaborators can confirm \`/defer\` (got association: ${params.authorAssociation ?? "none"}).`,
      };
    }
    if (!params.threadAuthorIsBot && requesterLower === prAuthorLower) {
      return {
        allowed: false,
        reason: "PR authors cannot self-defer human review threads; ask the reviewer or another maintainer to confirm `/defer`.",
      };
    }
    return { allowed: true, reason: "Confirmed by repository maintainer" };
  }

  // Default: reviewer_or_maintainer
  if (params.threadAuthorIsBot) {
    if (isMaintainer || requesterLower === prAuthorLower) {
      return { allowed: true, reason: "Bot suggestion deferred by PR author or maintainer" };
    }
    return {
      allowed: false,
      reason: "Only a maintainer or the PR author can defer a bot comment.",
    };
  }

  if (requesterLower === prAuthorLower) {
    return {
      allowed: false,
      reason: "PR authors cannot self-defer human review comments; ask the reviewer or a maintainer to reply `/defer`.",
    };
  }

  if (requesterLower === threadAuthorLower || isMaintainer) {
    return { allowed: true, reason: "Confirmed by thread reviewer or maintainer" };
  }

  return {
    allowed: false,
    reason: "Only the thread reviewer or a repository maintainer/collaborator can confirm `/defer`.",
  };
}

const SLASH_BLOCKING_RE = /(?:^|\r?\n)\s*\/blocking(?:\s|$)/i;
const SLASH_NON_BLOCKING_RE = /(?:^|\r?\n)\s*\/non-blocking(?:\s|$)/i;
const SLASH_DEFER_RE = /(?:^|\r?\n)\s*\/defer(?:[ \t]+([^\r\n]*))?(?=\r?\n|$)/i;

// Conventional comments: `label (decorations): subject`, `**label:** subject`, or numbered `11. Nit — subject`
// Requires `:` followed by whitespace, em/en-dash, or whitespace-surrounded hyphen so hyphenated words
// like `Security-wise` or `Bug-free` are never misparsed as labels.
const CONVENTIONAL_RE =
  /^\s*(?:[*_`>\-\s]*)(?:\d+\.\s+)?([a-zA-Z][a-zA-Z0-9_-]{1,20})(?:\s*\(([^)]+)\))?\s*(?:\*\*|\*)?\s*(?::(?:\*\*|\*)?\s+|[—–]\s+|\s+-\s+)(.+)/;

// Bracket style: `[nit] ...`, `[blocking] ...`, `[P1] ...`, `[P2] ...`, `1. [P1] ...`
const BRACKET_RE = /^\s*(?:[*_`>\-\s]*)(?:\d+\.\s+)?\[([^\]]{2,30})\]\s*[:\-—–]?\s*(.+)/;

// Common AI reviewer badges (CodeRabbit, Cursor Bugbot, Qodo, etc.)
const AI_CRITICAL_BADGE_RE =
  /(?:potential issue|critical|security|vulnerability|bug|error|race condition|data loss|🔴|🚨)/i;

export function isKnownBot(login: string, _isBotFlag: boolean, config: TruceConfig): boolean {
  const norm = normalizeBotLogin(login);
  return config.ai_bot_policy.known_bots.some((bot) => normalizeBotLogin(bot) === norm);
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
  // Check non-blocking BEFORE blocking because "non-blocking" contains "blocking"
  if (/\b(?:non[- ]?blocking|nonblocking|optional|if[- ]minor|nit|nitpick)\b/i.test(text)) {
    return "non_blocking";
  }
  if (/\b(?:blocking|blocker|must[- ]?fix)\b/i.test(text)) {
    return "blocking";
  }
  return null;
}

export interface ThreadDeferInspection {
  kind: "create" | "already_deferred" | "none";
  deferComment?: ThreadComment;
  customTitle?: string;
  existingReceipt?: {
    issueNumber: number;
    issueUrl: string;
    commentIndex: number;
  };
}

/**
 * Inspects a thread's full chronological comment history to determine whether there is
 * an unprocessed `/defer` request or a duplicate `/defer` on an already-deferred thread.
 * Prevents race-condition drops (cancel-in-progress) and avoids re-spamming error replies.
 */
export function inspectThreadDeferState(
  thread: ReviewThread,
  prAuthor: string,
  config: TruceConfig,
): ThreadDeferInspection {
  const root = thread.comments[0];
  if (!root || thread.isResolved) {
    return { kind: "none" };
  }

  const threadAuthorIsBot =
    isBotAccount(root.authorLogin, root.authorIsBot) ||
    isKnownBot(root.authorLogin, root.authorIsBot, config);

  let activeReceipt: { issueNumber: number; issueUrl: string; commentIndex: number } | undefined;
  let pendingDefer: { comment: ThreadComment; customTitle?: string } | null = null;

  for (let i = 0; i < thread.comments.length; i += 1) {
    const comment = thread.comments[i]!;
    const body = comment.body ?? "";
    const commentIsBot = isBotAccount(comment.authorLogin, comment.authorIsBot);

    if (commentIsBot) {
      DEFER_RECEIPT_RE.lastIndex = 0;
      let receiptMatch: RegExpExecArray | null = null;
      let current: RegExpExecArray | null;
      while ((current = DEFER_RECEIPT_RE.exec(body)) !== null) {
        receiptMatch = current;
      }
      if (receiptMatch) {
        const issueNumber = Number.parseInt(receiptMatch[1] ?? "", 10);
        const issueUrl = receiptMatch[2] ?? "";
        if (Number.isFinite(issueNumber) && issueUrl.length > 0) {
          activeReceipt = { issueNumber, issueUrl, commentIndex: i };
          pendingDefer = null;
          continue;
        }
      }

      if (body.includes(DEFER_ERROR_MARKER)) {
        pendingDefer = null;
      }
      continue;
    }

    if (body.includes(DEFER_ERROR_MARKER) || body.includes(DASHBOARD_COMMENT_MARKER)) {
      continue;
    }

    const deferMatch = body.match(SLASH_DEFER_RE);
    if (deferMatch) {
      pendingDefer = {
        comment,
        customTitle: deferMatch[1]?.trim() || undefined,
      };
      continue;
    }

    if (
      SLASH_NON_BLOCKING_RE.test(body) &&
      isAuthorizedForSeverityOverride({
        command: "non_blocking",
        requester: comment.authorLogin,
        prAuthor,
        threadAuthor: root.authorLogin,
        threadAuthorIsBot,
        authorAssociation: comment.authorAssociation,
      })
    ) {
      activeReceipt = undefined;
      pendingDefer = null;
    } else if (
      SLASH_BLOCKING_RE.test(body) &&
      isAuthorizedForSeverityOverride({
        command: "blocking",
        requester: comment.authorLogin,
        prAuthor,
        threadAuthor: root.authorLogin,
        threadAuthorIsBot,
        authorAssociation: comment.authorAssociation,
      })
    ) {
      activeReceipt = undefined;
      pendingDefer = null;
    }
  }

  if (!pendingDefer) {
    return { kind: "none", existingReceipt: activeReceipt };
  }

  if (activeReceipt) {
    return {
      kind: "already_deferred",
      deferComment: pendingDefer.comment,
      customTitle: pendingDefer.customTitle,
      existingReceipt: activeReceipt,
    };
  }

  return {
    kind: "create",
    deferComment: pendingDefer.comment,
    customTitle: pendingDefer.customTitle,
  };
}

function findLastSlashOverride(
  comments: ThreadComment[],
  ctx: {
    prAuthor?: string;
    threadAuthor: string;
    threadAuthorIsBot: boolean;
  },
): {
  override: Severity | null;
  isDeferred: boolean;
  deferredIssueNumber?: number;
  deferredIssueUrl?: string;
  deferPending: boolean;
} {
  let override: Severity | null = null;
  let isDeferred = false;
  let deferredIssueNumber: number | undefined;
  let deferredIssueUrl: string | undefined;
  let deferPending = false;

  for (const comment of comments) {
    const body = comment.body ?? "";
    const commentIsBot = isBotAccount(comment.authorLogin, comment.authorIsBot);

    // Only trust verified defer receipt markers posted by a bot account
    if (commentIsBot) {
      DEFER_RECEIPT_RE.lastIndex = 0;
      let receiptMatch: RegExpExecArray | null = null;
      let current: RegExpExecArray | null;
      while ((current = DEFER_RECEIPT_RE.exec(body)) !== null) {
        receiptMatch = current;
      }
      if (receiptMatch) {
        const issueNum = Number.parseInt(receiptMatch[1] ?? "", 10);
        const issueUrl = receiptMatch[2] ?? "";
        if (Number.isFinite(issueNum) && issueUrl.length > 0) {
          isDeferred = true;
          override = "non_blocking";
          deferredIssueNumber = issueNum;
          deferredIssueUrl = issueUrl;
          deferPending = false;
        }
      }
      continue;
    }

    // Ignore error/dashboard markers when scanning human slash commands
    if (body.includes(DEFER_ERROR_MARKER) || body.includes(DASHBOARD_COMMENT_MARKER)) {
      continue;
    }

    if (SLASH_DEFER_RE.test(body)) {
      if (!isDeferred) {
        deferPending = true;
      }
    } else if (SLASH_NON_BLOCKING_RE.test(body)) {
      if (
        isAuthorizedForSeverityOverride({
          command: "non_blocking",
          requester: comment.authorLogin,
          prAuthor: ctx.prAuthor,
          threadAuthor: ctx.threadAuthor,
          threadAuthorIsBot: ctx.threadAuthorIsBot,
          authorAssociation: comment.authorAssociation,
        })
      ) {
        override = "non_blocking";
        isDeferred = false;
        deferredIssueNumber = undefined;
        deferredIssueUrl = undefined;
        deferPending = false;
      }
    } else if (SLASH_BLOCKING_RE.test(body)) {
      if (
        isAuthorizedForSeverityOverride({
          command: "blocking",
          requester: comment.authorLogin,
          prAuthor: ctx.prAuthor,
          threadAuthor: ctx.threadAuthor,
          threadAuthorIsBot: ctx.threadAuthorIsBot,
          authorAssociation: comment.authorAssociation,
        })
      ) {
        override = "blocking";
        isDeferred = false;
        deferredIssueNumber = undefined;
        deferredIssueUrl = undefined;
        deferPending = false;
      }
    }
  }

  return { override, isDeferred, deferredIssueNumber, deferredIssueUrl, deferPending };
}

export function classifyThread(
  thread: ReviewThread,
  originRound: number,
  config: TruceConfig,
  prAuthor?: string,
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
  const threadAuthorIsBot = isBotOrigin || isBotAccount(root.authorLogin, root.authorIsBot);
  const summary = extractSummary(root.body);

  // 1. Explicit slash command override or verified defer receipt takes highest precedence
  const { override, isDeferred, deferredIssueNumber, deferredIssueUrl, deferPending } =
    findLastSlashOverride(thread.comments, {
      prAuthor,
      threadAuthor: root.authorLogin,
      threadAuthorIsBot,
    });
  if (override) {
    return {
      severity: override,
      label: isDeferred ? "deferred" : override === "non_blocking" ? "non-blocking" : "blocking",
      reason: isDeferred
        ? `Deferred to follow-up issue #${deferredIssueNumber}`
        : `Explicit /${override === "blocking" ? "blocking" : "non-blocking"} override`,
      isBotOrigin,
      isDeferred,
      deferredIssueNumber,
      deferredIssueUrl,
      deferPending: false,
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
      /\((?:non-?blocking|optional)\)/i.test(root.body) ||
      /\bfeel free to ignore\b/i.test(bodyLower)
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

  // 3. AI Bot Policy handling (only for known AI reviewers; critical/explicit blocking never downgraded)
  if (isBotOrigin && config.ai_bot_policy.enabled) {
    const looksCritical = AI_CRITICAL_BADGE_RE.test(root.body);

    if (severity === "blocking") {
      // Preserve explicit blocking classification
    } else if (looksCritical) {
      severity = "blocking";
      label = label ?? "ai-issue";
      reason = "AI reviewer flagged potential bug/security issue";
    } else if (originRound > config.ai_bot_policy.max_rounds) {
      return {
        severity: "non_blocking",
        label: label ?? "ai-capped",
        reason: `AI reviewer exceeded max_rounds (${config.ai_bot_policy.max_rounds})`,
        isBotOrigin: true,
        isDeferred: false,
        suppressedByAiCap: true,
        summary,
      };
    } else if (config.ai_bot_policy.downgrade_nits) {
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
    } else if (mode === "review_state") {
      // review_state mode: REQUEST_CHANGES -> blocking; COMMENTED / APPROVED -> non_blocking
      if (root.reviewState === "CHANGES_REQUESTED") {
        severity = "blocking";
        reason = "Submitted under CHANGES_REQUESTED review";
      } else if (root.reviewState === "COMMENTED" || root.reviewState === "APPROVED") {
        severity = "non_blocking";
        reason = `Submitted under ${root.reviewState} review`;
      } else {
        severity = "blocking";
        reason = "Unlabeled review thread";
      }
    } else {
      // triage mode (default): never silently hide unlabeled COMMENTED human feedback
      if (root.reviewState === "CHANGES_REQUESTED") {
        severity = "blocking";
        reason = "Submitted under CHANGES_REQUESTED review";
      } else if (root.reviewState === "APPROVED") {
        severity = "non_blocking";
        reason = "Submitted under APPROVED review";
      } else {
        severity = "needs_triage";
        label = "needs-triage";
        reason = "Unlabeled comment — reply /blocking or /non-blocking to confirm";
      }
    }
  }

  return {
    severity,
    label,
    reason,
    isBotOrigin,
    isDeferred: false,
    deferPending: deferPending || undefined,
    suppressedByAiCap: false,
    summary,
  };
}
