import type { DeferConfig, ReviewThread, Severity, ThreadComment, TruceConfig } from "./types.js";
import {
  classifyAiBotComment,
  isMetadataBadgeLine,
  normalizeBotLogin,
  stripNonSignalSections,
} from "./ai-adapters.js";
import { compileClassificationPattern } from "./defaults.js";

export { normalizeBotLogin } from "./ai-adapters.js";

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

/** Labels of known-bot comments listed in the collapsed "AI suggestions" section (never block). */
export const AI_SUGGESTION_UNRATED_LABEL = "ai-unrated";
export const AI_SUGGESTION_MEDIUM_LABEL = "ai-medium";
export function isAiSuggestionLabel(label: string | null): boolean {
  return label === AI_SUGGESTION_UNRATED_LABEL || label === AI_SUGGESTION_MEDIUM_LABEL;
}
const DASHBOARD_COMMENT_MARKER = "<!-- pr-truce:dashboard -->";
const DEFER_RECEIPT_RE = /<!--\s*pr-truce:deferred\s+issue=#(\d+)\s+url=(\S+)\s*-->/g;
const MAINTAINER_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);
const TRUSTED_ACTION_BOT_LOGINS = new Set(["github-actions", "pr-truce"]);

export function isBotAccount(login: string, isBotFlag: boolean): boolean {
  return isBotFlag || login.toLowerCase().endsWith("[bot]");
}

export function formatDeferReceiptMarker(issueNumber: number, issueUrl: string): string {
  return `<!-- pr-truce:deferred issue=#${issueNumber} url=${issueUrl} -->`;
}

export function formatDeferSourceMarker(prNumber: number, threadId: string): string {
  return `<!-- pr-truce:defer-source pr=${prNumber} thread=${threadId} -->`;
}

/**
 * Neutralizes any `<!-- pr-truce:... -->` marker inside untrusted text (e.g. a review comment quoted
 * into a defer issue) so it can never be mistaken for a marker PR Truce wrote itself.
 */
export function neutralizePrTruceMarkers(text: string): string {
  return text.replace(/<!--(\s*pr-truce:)/gi, "&lt;!--$1");
}

export function stripQuotedAndFenced(body: string): string {
  return body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/^[ \t]*>.*$/gm, "");
}

export function isTrustedReceiptAuthor(
  comment: ThreadComment,
  _config?: TruceConfig,
  trustedActorLogin?: string,
): boolean {
  if (
    trustedActorLogin &&
    normalizeBotLogin(comment.authorLogin) === normalizeBotLogin(trustedActorLogin)
  ) {
    return true;
  }
  if (!isBotAccount(comment.authorLogin, comment.authorIsBot)) {
    return false;
  }
  return TRUSTED_ACTION_BOT_LOGINS.has(normalizeBotLogin(comment.authorLogin));
}

export function findDeferReceipt(
  comments: ThreadComment[],
  options: { config?: TruceConfig; trustedActorLogin?: string } = {},
): {
  issueNumber: number;
  issueUrl: string;
  commentIndex: number;
} | null {
  let latest: { issueNumber: number; issueUrl: string; commentIndex: number } | null = null;
  for (let i = 0; i < comments.length; i += 1) {
    const comment = comments[i];
    if (!comment || !isTrustedReceiptAuthor(comment, options.config, options.trustedActorLogin)) {
      continue;
    }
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

export function isKnownBot(login: string, _isBotFlag: boolean, config: TruceConfig): boolean {
  const norm = normalizeBotLogin(login);
  return config.ai_bot_policy.known_bots.some((bot) => normalizeBotLogin(bot) === norm);
}

export function extractSummary(body: string, maxLen = 88): string {
  const signalBody = stripNonSignalSections(body);
  const rawLines = signalBody
    .split(/\r?\n/)
    .map((line) => line.replace(/^>+\s?/, "").trim())
    .filter((line) => line.length > 0);

  let chosenLine = rawLines[0] ?? "";
  if (rawLines.length > 1 && isMetadataBadgeLine(rawLines[0]!)) {
    chosenLine = rawLines[1]!;
  }

  const cleanedLine = chosenLine
    .replace(/<img\b[^>]*>/gi, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/^#{1,6}\s+/, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const firstLine = cleanedLine || "(empty comment)";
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

interface ThreadCommandState {
  override: Severity | null;
  isDeferred: boolean;
  deferredIssueNumber?: number;
  deferredIssueUrl?: string;
  deferPending: boolean;
  activeReceipt?: {
    issueNumber: number;
    issueUrl: string;
    commentIndex: number;
  };
  pendingDefer: {
    comment: ThreadComment;
    customTitle?: string;
  } | null;
}

function reduceThreadCommands(
  thread: ReviewThread,
  config: TruceConfig,
  options: { prAuthor?: string; trustedActorLogin?: string } = {},
): ThreadCommandState {
  const root = thread.comments[0];
  if (!root) {
    return {
      override: null,
      isDeferred: false,
      deferPending: false,
      pendingDefer: null,
    };
  }

  const threadAuthorIsBot =
    isBotAccount(root.authorLogin, root.authorIsBot) ||
    isKnownBot(root.authorLogin, root.authorIsBot, config);

  let override: Severity | null = null;
  let isDeferred = false;
  let deferredIssueNumber: number | undefined;
  let deferredIssueUrl: string | undefined;
  let deferPending = false;
  let activeReceipt: { issueNumber: number; issueUrl: string; commentIndex: number } | undefined;
  let pendingDefer: { comment: ThreadComment; customTitle?: string } | null = null;

  for (let i = 0; i < thread.comments.length; i += 1) {
    const comment = thread.comments[i]!;
    const body = comment.body ?? "";

    if (isTrustedReceiptAuthor(comment, config, options.trustedActorLogin)) {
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
          isDeferred = true;
          override = "non_blocking";
          deferredIssueNumber = issueNumber;
          deferredIssueUrl = issueUrl;
          pendingDefer = null;
          deferPending = false;
          continue;
        }
      }

      if (body.includes(DEFER_ERROR_MARKER)) {
        pendingDefer = null;
        if (body.includes("Could not defer this thread:")) {
          deferPending = false;
        }
        continue;
      }

      if (isBotAccount(comment.authorLogin, comment.authorIsBot)) {
        continue;
      }
    }

    if (body.includes(DEFER_ERROR_MARKER) || body.includes(DASHBOARD_COMMENT_MARKER)) {
      continue;
    }

    const commandText = stripQuotedAndFenced(body);
    const deferMatch = commandText.match(SLASH_DEFER_RE);
    if (deferMatch) {
      pendingDefer = {
        comment,
        customTitle: deferMatch[1]?.trim() || undefined,
      };
      if (!isDeferred) {
        deferPending = options.prAuthor
          ? isAuthorizedToDefer({
              requester: comment.authorLogin,
              prAuthor: options.prAuthor,
              threadAuthor: root.authorLogin,
              threadAuthorIsBot,
              authorAssociation: comment.authorAssociation,
              allowedAuthors: config.defer.allowed_authors,
            }).allowed
          : true;
      }
      continue;
    }

    if (
      SLASH_NON_BLOCKING_RE.test(commandText) &&
      isAuthorizedForSeverityOverride({
        command: "non_blocking",
        requester: comment.authorLogin,
        prAuthor: options.prAuthor,
        threadAuthor: root.authorLogin,
        threadAuthorIsBot,
        authorAssociation: comment.authorAssociation,
      })
    ) {
      override = "non_blocking";
      isDeferred = false;
      deferredIssueNumber = undefined;
      deferredIssueUrl = undefined;
      activeReceipt = undefined;
      pendingDefer = null;
      deferPending = false;
    } else if (
      SLASH_BLOCKING_RE.test(commandText) &&
      isAuthorizedForSeverityOverride({
        command: "blocking",
        requester: comment.authorLogin,
        prAuthor: options.prAuthor,
        threadAuthor: root.authorLogin,
        threadAuthorIsBot,
        authorAssociation: comment.authorAssociation,
      })
    ) {
      override = "blocking";
      isDeferred = false;
      deferredIssueNumber = undefined;
      deferredIssueUrl = undefined;
      activeReceipt = undefined;
      pendingDefer = null;
      deferPending = false;
    }
  }

  return {
    override,
    isDeferred,
    deferredIssueNumber,
    deferredIssueUrl,
    deferPending,
    activeReceipt,
    pendingDefer,
  };
}

/**
 * Inspects a thread's full chronological comment history to determine whether there is
 * an unprocessed `/defer` request or a duplicate `/defer` on an already-deferred thread.
 * Prevents race-condition drops and avoids re-spamming error replies.
 */
export function inspectThreadDeferState(
  thread: ReviewThread,
  prAuthor: string,
  config: TruceConfig,
  options: { trustedActorLogin?: string } = {},
): ThreadDeferInspection {
  const root = thread.comments[0];
  if (!root || thread.isResolved) {
    return { kind: "none" };
  }

  const state = reduceThreadCommands(thread, config, {
    prAuthor,
    trustedActorLogin: options.trustedActorLogin,
  });

  if (!state.pendingDefer) {
    return { kind: "none", existingReceipt: state.activeReceipt };
  }

  if (state.activeReceipt) {
    return {
      kind: "already_deferred",
      deferComment: state.pendingDefer.comment,
      customTitle: state.pendingDefer.customTitle,
      existingReceipt: state.activeReceipt,
    };
  }

  return {
    kind: "create",
    deferComment: state.pendingDefer.comment,
    customTitle: state.pendingDefer.customTitle,
  };
}

/** Only the first lines are tested: team markers sit at the top, and it bounds regex work. */
const CUSTOM_PATTERN_LINES = 5;

function matchCustomPatterns(
  body: string,
  config: TruceConfig,
): { severity: "blocking" | "non_blocking"; pattern: string } | null {
  const { blocking_patterns, non_blocking_patterns } = config.classification;
  if (blocking_patterns.length === 0 && non_blocking_patterns.length === 0) return null;
  const lines = stripNonSignalSections(body)
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .slice(0, CUSTOM_PATTERN_LINES);
  const find = (patterns: string[]) =>
    patterns.find((p) => {
      const re = compileClassificationPattern(p);
      return re !== null && lines.some((line) => re.test(line));
    });
  const blocking = find(blocking_patterns);
  if (blocking !== undefined) return { severity: "blocking", pattern: blocking };
  const nonBlocking = find(non_blocking_patterns);
  if (nonBlocking !== undefined) return { severity: "non_blocking", pattern: nonBlocking };
  return null;
}

export function classifyThread(
  thread: ReviewThread,
  originRound: number,
  config: TruceConfig,
  prAuthor?: string,
  options: { trustedActorLogin?: string } = {},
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

  // 1. Explicit slash command override or verified defer receipt takes highest precedence
  const { override, isDeferred, deferredIssueNumber, deferredIssueUrl, deferPending } =
    reduceThreadCommands(thread, config, {
      prAuthor,
      trustedActorLogin: options.trustedActorLogin,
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

  // 2. Team-defined patterns, tested line by line on the first lines of the comment
  const customMatch = matchCustomPatterns(root.body, config);
  if (customMatch) {
    return {
      severity: customMatch.severity,
      label: customMatch.severity === "blocking" ? "blocking" : "non-blocking",
      reason: `Team pattern /${customMatch.pattern}/`,
      isBotOrigin,
      isDeferred: false,
      deferPending: deferPending || undefined,
      suppressedByAiCap: false,
      summary,
    };
  }

  const blockingSet = new Set(config.classification.blocking_prefixes.map((s) => s.toLowerCase()));
  const nonBlockingSet = new Set(
    config.classification.non_blocking_prefixes.map((s) => s.toLowerCase()),
  );

  // 2. Check inline global decoration anywhere in first signal line, e.g. `(non-blocking)`
  const signalBody = stripNonSignalSections(root.body);
  const firstLine = signalBody.split(/\r?\n/).find((l) => l.trim().length > 0) ?? "";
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

  // Check standalone parenthetical or informal phrases in the signal body (outside code blocks & <details>)
  if (!severity) {
    const bodyLower = signalBody.toLowerCase();
    if (
      /\((?:non-?blocking|optional)\)/i.test(signalBody) ||
      /\bfeel free to ignore\b/i.test(bodyLower)
    ) {
      severity = "non_blocking";
      label = "non-blocking";
      reason = "Explicitly marked non-blocking/optional";
    } else if (/\(blocking\)/i.test(signalBody) || /\bmust fix\b/i.test(bodyLower)) {
      severity = "blocking";
      label = "blocking";
      reason = "Explicitly marked blocking/must-fix";
    }
  }

  // 3. AI Bot Policy handling (structured bot adapters; never guess blocking from free-text prose/code)
  if (isBotOrigin && config.ai_bot_policy.enabled) {
    if (severity === "blocking" || severity === "non_blocking") {
      // Preserve explicit conventional/bracket/parenthetical classification
    } else {
      const aiBadge = classifyAiBotComment(root.authorLogin, root.body);
      if (aiBadge?.severity === "blocking") {
        severity = "blocking";
        label = aiBadge.label;
        reason = aiBadge.reason;
      } else if (originRound > config.ai_bot_policy.max_rounds) {
        return {
          severity: "non_blocking",
          label: "ai-capped",
          reason: `AI reviewer exceeded max_rounds (${config.ai_bot_policy.max_rounds})`,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || undefined,
          suppressedByAiCap: true,
          summary,
        };
      } else if (aiBadge?.severity === "non_blocking") {
        if (config.ai_bot_policy.downgrade_nits) {
          return {
            severity: "non_blocking",
            label: aiBadge.label,
            reason: aiBadge.reason,
            isBotOrigin: true,
            isDeferred: false,
            deferPending: deferPending || undefined,
            suppressedByAiCap: false,
            summary,
          };
        }
        return {
          severity: "needs_triage",
          label: aiBadge.label,
          reason: aiBadge.reason,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || undefined,
          suppressedByAiCap: false,
          summary,
        };
      } else if (aiBadge?.severity === "needs_triage" && config.ai_bot_policy.medium === "collapse") {
        // Bot rated it medium: most of a bot's comments land here, so list them with the AI suggestions
        // instead of asking a human to confirm each. `/blocking` promotes one.
        return {
          severity: "non_blocking",
          label: AI_SUGGESTION_MEDIUM_LABEL,
          reason: `${aiBadge.reason.replace(/ — confirm if blocking$/, "")} — listed under AI suggestions; reply /blocking to promote`,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || undefined,
          suppressedByAiCap: false,
          summary,
        };
      } else if (aiBadge?.severity === "needs_triage") {
        return {
          severity: "needs_triage",
          label: aiBadge.label,
          reason: aiBadge.reason,
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || undefined,
          suppressedByAiCap: false,
          summary,
        };
      } else if (config.ai_bot_policy.unrated === "collapse") {
        // No severity rating (e.g. Copilot): keep it visible but out of the way. It never blocks;
        // an authorized `/blocking` reply promotes it (handled by the override above).
        return {
          severity: "non_blocking",
          label: AI_SUGGESTION_UNRATED_LABEL,
          reason: "AI reviewer gave no severity rating — listed under AI suggestions (unrated); reply /blocking to promote",
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || undefined,
          suppressedByAiCap: false,
          summary,
        };
      } else {
        return {
          severity: "needs_triage",
          label: "needs-triage",
          reason: "AI reviewer comment without a recognized severity badge — reply /blocking or /non-blocking to confirm",
          isBotOrigin: true,
          isDeferred: false,
          deferPending: deferPending || undefined,
          suppressedByAiCap: false,
          summary,
        };
      }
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
