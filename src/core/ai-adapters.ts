import type { Severity } from "./types.js";

export interface AiBadgeClassification {
  severity: Severity;
  label: string;
  reason: string;
  exemptFromRoundCap: boolean;
}

export function normalizeBotLogin(login: string): string {
  const norm = login.toLowerCase().replace(/\[bot\]$/, "");
  // The REST API names Copilot's review comments "Copilot"; GraphQL uses its app login.
  return norm === "copilot" ? "copilot-pull-request-reviewer" : norm;
}

export function isCopilotReviewer(login: string): boolean {
  return normalizeBotLogin(login) === "copilot-pull-request-reviewer";
}

/**
 * True for a bot review that only reports it could not review the PR (quota, rate limit, failure),
 * e.g. Copilot's "Copilot was unable to review this pull request because ...". Such a review is
 * not a review round: counting it would report "nothing blocking" before any AI read the code.
 */
export function isBotReviewFailureNotice(body: string): boolean {
  return /\b(?:unable to (?:review|generate a review)|could(?: not|n't) review|failed to review|review (?:failed|was skipped)|insufficient (?:remaining )?quota|rate limit (?:exceeded|reached))\b/i.test(
    body,
  );
}

/**
 * Removes every `<details>` block, nested ones included (CodeRabbit nests "Prompt for AI agents"
 * inside "Committable suggestion"): a lazy regex would stop at the inner `</details>` and leave the
 * outer block's tail behind. An unclosed `<details>` swallows the rest of the body.
 */
export function stripDetailsBlocks(body: string): string {
  const tag = /<(\/?)details\b[^>]*>/gi;
  let out = "";
  let depth = 0;
  let keepFrom = 0;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(body)) !== null) {
    if (m[1] !== "/") {
      if (depth === 0) out += body.slice(keepFrom, m.index);
      depth++;
    } else if (depth > 0) {
      depth--;
      if (depth === 0) keepFrom = m.index + m[0].length;
    }
  }
  return depth > 0 ? out : out + body.slice(keepFrom);
}

/**
 * Strips `<details>...</details>` blocks (nested or unclosed), fenced code blocks
 * (``` and ~~~), and HTML comments (`<!-- ... -->`) while preserving blockquotes (`> ...`).
 */
export function stripNonSignalSections(body: string): string {
  return stripDetailsBlocks(body)
    .replace(/```[\s\S]*?```/g, "")
    .replace(/~~~[\s\S]*?~~~/g, "")
    .replace(/<!--[\s\S]*?-->/g, "");
}

const CODERABBIT_LEGACY_CATEGORIES = new Set([
  "potential issue",
  "nitpick",
  "refactor suggestion",
  "outside diff range",
  "verification agent",
  "duplicate comment",
]);

const CODERABBIT_LEVEL_RE = /^(critical|major|minor|trivial)(?:\s*[:(]|\s*$)/i;
const CODERABBIT_LEGACY_ISSUE_RE = /^potential issue(?:\s*[:(]|\s*$)/i;
const CODERABBIT_LEGACY_NIT_RE =
  /^(?:nitpick|nit|refactor suggestion|style suggestion|minor suggestion|outside diff range|duplicate comment)(?:\s*[:(]|\s*$)/i;

const EXPLICIT_NIT_START_RE =
  /^\s*[_*`>\s]*(?:🧹|🛠️|💡|📝|✨)?\s*(?:nitpick|nit|refactor suggestion|style suggestion|minor suggestion|trivial|minor)(?![a-zA-Z0-9])/i;

function cleanHeaderLine(line: string): string {
  return line
    .replace(/<img\b[^>]*\balt=["']([^"']+)["'][^>]*>/gi, "$1")
    .replace(/!\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/[*_`]+/g, "")
    .replace(/^\s*>+\s?/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLeadingNonLetters(segment: string): string {
  return segment.replace(/^[^a-zA-Z]+/, "").trim();
}

/** 2–5 short badge segments with no sentence punctuation, e.g. `Functional Correctness | Major | Quick win`. */
function isBadgeRow(segments: string[]): boolean {
  return (
    segments.length >= 2 &&
    segments.length <= 5 &&
    segments.every((seg) => {
      const s = stripLeadingNonLetters(seg);
      return s.length > 0 && s.length <= 40 && !/[.!?:]/.test(s);
    })
  );
}

function mapCodeRabbitLevel(level: string): AiBadgeClassification {
  const norm = level.toLowerCase();
  if (norm === "critical") {
    return {
      severity: "blocking",
      label: "ai-critical",
      reason: "CodeRabbit marked issue as Critical",
      exemptFromRoundCap: true,
    };
  }
  if (norm === "major") {
    return {
      severity: "blocking",
      label: "ai-major",
      reason: "CodeRabbit marked issue as Major",
      exemptFromRoundCap: true,
    };
  }
  if (norm === "minor") {
    return {
      severity: "non_blocking",
      label: "ai-minor",
      reason: "CodeRabbit marked suggestion as Minor",
      exemptFromRoundCap: false,
    };
  }
  return {
    severity: "non_blocking",
    label: "ai-trivial",
    reason: "CodeRabbit marked suggestion as Trivial",
    exemptFromRoundCap: false,
  };
}

function classifyCodeRabbitLine(line: string): AiBadgeClassification | null {
  const cleaned = cleanHeaderLine(line);
  if (!cleaned) return null;

  const segments = cleaned
    .split(/\s*[·|]\s*/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  if (segments.length === 0) return null;

  const seg0Clean = stripLeadingNonLetters(segments[0]!);
  const seg0Lower = seg0Clean.toLowerCase();

  // Check explicit severity token in segment 0 (new format: `🟠 Major · Functional Correctness · Quick win`)
  const seg0LevelMatch = seg0Clean.match(CODERABBIT_LEVEL_RE);
  if (seg0LevelMatch?.[1]) {
    return mapCodeRabbitLevel(seg0LevelMatch[1]);
  }

  // Check segment 1 ONLY when segment 0 is a legacy CodeRabbit category badge (`_⚠️ Potential issue_ | _🟠 Major_`)
  if (segments[1] && CODERABBIT_LEGACY_CATEGORIES.has(seg0Lower)) {
    const seg1Clean = stripLeadingNonLetters(segments[1]);
    const seg1LevelMatch = seg1Clean.match(CODERABBIT_LEVEL_RE);
    if (seg1LevelMatch?.[1]) {
      return mapCodeRabbitLevel(seg1LevelMatch[1]);
    }
  }

  // Category-first badge rows (CodeRabbit, mid-2026): `_🎯 Functional Correctness_ | _🟠 Major_ | _⚡ Quick win_`.
  // Only for short, prose-free badge rows, so a sentence that happens to contain "major" never matches.
  if (isBadgeRow(segments)) {
    for (const seg of segments.slice(1)) {
      const levelMatch = stripLeadingNonLetters(seg).match(CODERABBIT_LEVEL_RE);
      if (levelMatch?.[1]) {
        return mapCodeRabbitLevel(levelMatch[1]);
      }
    }
  }

  // Legacy CodeRabbit badges without explicit Major/Minor level token
  if (CODERABBIT_LEGACY_ISSUE_RE.test(seg0Clean)) {
    return {
      severity: "blocking",
      label: "ai-issue",
      reason: "CodeRabbit flagged potential issue",
      exemptFromRoundCap: true,
    };
  }
  if (CODERABBIT_LEGACY_NIT_RE.test(seg0Clean)) {
    return {
      severity: "non_blocking",
      label: "ai-nit",
      reason: "CodeRabbit marked suggestion as non-blocking nit",
      exemptFromRoundCap: false,
    };
  }

  return null;
}

function mapLevelToken(
  token: string,
  botDisplayName: string,
): AiBadgeClassification | null {
  const norm = token.toLowerCase();
  if (norm === "critical" || norm === "p0") {
    return {
      severity: "blocking",
      label: "ai-critical",
      reason: `${botDisplayName} marked issue as ${norm.toUpperCase()}`,
      exemptFromRoundCap: true,
    };
  }
  if (norm === "high" || norm === "major" || norm === "blocker" || norm === "p1") {
    return {
      severity: "blocking",
      label: `ai-${norm}`,
      reason: `${botDisplayName} marked issue as ${norm}`,
      exemptFromRoundCap: true,
    };
  }
  if (norm === "medium" || norm === "moderate") {
    return {
      severity: "needs_triage",
      label: `ai-${norm}`,
      reason: `${botDisplayName} marked item as ${norm} priority — confirm if blocking`,
      exemptFromRoundCap: false,
    };
  }
  if (
    norm === "minor" ||
    norm === "low" ||
    norm === "trivial" ||
    norm === "nit" ||
    norm === "nitpick" ||
    norm === "info" ||
    norm === "p2" ||
    norm === "p3"
  ) {
    return {
      severity: "non_blocking",
      label: `ai-${norm}`,
      reason: `${botDisplayName} marked suggestion as ${norm}`,
      exemptFromRoundCap: false,
    };
  }
  return null;
}

function classifyGeminiLine(line: string): AiBadgeClassification | null {
  // Markdown badge: ![high](...), HTML <img alt="high">, or *.svg URLs like high-priority.svg
  const mdBadge = line.match(/!\[(critical|high|medium|low)(?:[- ]priority)?\]\([^)]*\)/i);
  if (mdBadge?.[1]) {
    return mapLevelToken(mdBadge[1], "Gemini Code Assist");
  }

  const imgBadge = line.match(/<img\b[^>]*\balt=["'](critical|high|medium|low)(?:[- ]priority)?["'][^>]*>/i);
  if (imgBadge?.[1]) {
    return mapLevelToken(imgBadge[1], "Gemini Code Assist");
  }

  const svgBadge = line.match(/\/(critical|high|medium|low)(?:-priority)?\.svg\b/i);
  if (svgBadge?.[1]) {
    return mapLevelToken(svgBadge[1], "Gemini Code Assist");
  }

  const kvMatch = line.match(/(?:priority|severity)\s*:\s*(critical|high|medium|low)\b/i);
  if (kvMatch?.[1]) {
    return mapLevelToken(kvMatch[1], "Gemini Code Assist");
  }

  const boldMatch = line.match(/^\s*\*\*(critical|high|medium|low)\*\*\s*$/i);
  if (boldMatch?.[1]) {
    return mapLevelToken(boldMatch[1], "Gemini Code Assist");
  }

  return null;
}

function classifyCursorLine(line: string, isFirstLine: boolean): AiBadgeClassification | null {
  const kvMatch =
    line.match(/(?:severity|priority)\s*:\s*(critical|high|medium|low)\b/i) ??
    line.match(/\b(critical|high|medium|low)\s+severity\b/i);
  if (kvMatch?.[1]) {
    return mapLevelToken(kvMatch[1], "Cursor Bugbot");
  }

  if (/^\s*(?:#{1,4}\s+|\*\*)\s*bug\s*[:*]/i.test(line)) {
    return {
      severity: "blocking",
      label: "ai-bug",
      reason: "Cursor Bugbot flagged explicit Bug heading",
      exemptFromRoundCap: true,
    };
  }

  if (isFirstLine && EXPLICIT_NIT_START_RE.test(line)) {
    return {
      severity: "non_blocking",
      label: "ai-nit",
      reason: "Cursor Bugbot marked suggestion as nit",
      exemptFromRoundCap: false,
    };
  }

  return null;
}

function classifyGenericBotLine(line: string, isFirstLine: boolean): AiBadgeClassification | null {
  const badgePattern =
    /(?:!\[|<img\b[^>]*\balt=["'])(critical|high|major|blocker|p0|p1|medium|moderate|minor|low|trivial|nit|nitpick|info|p2|p3)(?:[- ]?(?:priority|severity))?(?:\]\([^)]*\)|["'][^>]*>)/i;
  const badgeMatch = line.match(badgePattern);
  if (badgeMatch?.[1]) {
    return mapLevelToken(badgeMatch[1], "AI reviewer");
  }

  const kvMatch = line.match(
    /(?:severity|priority|impact)\s*:\s*(critical|high|major|blocker|p0|p1|medium|moderate|minor|low|trivial|nit|nitpick|info|p2|p3)\b/i,
  );
  if (kvMatch?.[1]) {
    return mapLevelToken(kvMatch[1], "AI reviewer");
  }

  if (isFirstLine) {
    if (/^\s*>\s*\[!CAUTION\]/i.test(line)) {
      return {
        severity: "blocking",
        label: "ai-caution",
        reason: "AI reviewer flagged CAUTION alert",
        exemptFromRoundCap: true,
      };
    }
    if (/^\s*>\s*\[!(?:TIP|NOTE)\]/i.test(line)) {
      return {
        severity: "non_blocking",
        label: "ai-note",
        reason: "AI reviewer posted informational TIP/NOTE",
        exemptFromRoundCap: false,
      };
    }
    if (EXPLICIT_NIT_START_RE.test(line)) {
      return {
        severity: "non_blocking",
        label: "ai-nit",
        reason: "AI reviewer marked suggestion as nit",
        exemptFromRoundCap: false,
      };
    }
  }

  return null;
}

/**
 * Returns true when a header line consists purely of bot severity/category/effort metadata badges
 * (e.g., CodeRabbit's `**🟠 Major** · **Functional Correctness** · **Quick win**` or a badge `<img>`),
 * so summary extraction can skip to the descriptive sentence on the next line.
 */
export function isMetadataBadgeLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;

  // Pure markdown or HTML image badge line
  if (/^(?:!\[[^\]]*\]\([^)]*\)|<img\b[^>]*>|\s)+$/i.test(trimmed)) {
    return true;
  }

  // Standalone bold/key-value severity header line
  if (
    /^\s*(?:\*\*(?:critical|high|medium|low|major|minor|trivial)\*\*|(?:severity|priority|impact)\s*:\s*(?:critical|high|medium|low|major|minor|trivial|blocker|moderate|info|p[0-3]))\s*$/i.test(
      trimmed,
    )
  ) {
    return true;
  }

  const cleaned = cleanHeaderLine(trimmed);
  if (!cleaned) return true;

  // Multi-segment badge lines separated by `·` or `|` without prose colons
  if (/[·|]/.test(cleaned) && !cleaned.includes(":")) {
    const segments = cleaned
      .split(/\s*[·|]\s*/)
      .map((s) => stripLeadingNonLetters(s))
      .filter((s) => s.length > 0);
    if (
      segments.length >= 2 &&
      segments.every((seg) => seg.length <= 40 && !/[.!?]$/.test(seg))
    ) {
      const first = segments[0]!;
      if (
        CODERABBIT_LEVEL_RE.test(first) ||
        CODERABBIT_LEGACY_CATEGORIES.has(first.toLowerCase()) ||
        (segments.length <= 5 && segments.slice(1).some((seg) => CODERABBIT_LEVEL_RE.test(seg)))
      ) {
        return true;
      }
    }
  }

  // Single CodeRabbit badge without trailing prose (e.g., `_⚠️ Potential issue_` or `**🟠 Major**`)
  const single = stripLeadingNonLetters(cleaned);
  if (/^(?:critical|major|minor|trivial|potential issue|nitpick|refactor suggestion|outside diff range)$/i.test(single)) {
    return true;
  }

  return false;
}

/**
 * Classifies a known AI reviewer's comment strictly from structured header badges/callouts
 * on the first 2 non-empty signal lines (never scanning code blocks, `<details>`, or free-text prose).
 */
export function classifyAiBotComment(
  authorLogin: string,
  body: string,
): AiBadgeClassification | null {
  const stripped = stripNonSignalSections(body);
  const headerLines = stripped
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 2);

  if (headerLines.length === 0) return null;

  const bot = normalizeBotLogin(authorLogin);

  if (bot === "coderabbitai") {
    for (const line of headerLines) {
      const res = classifyCodeRabbitLine(line);
      if (res) return res;
    }
    return null;
  }

  if (bot === "gemini-code-assist") {
    for (const line of headerLines) {
      const res = classifyGeminiLine(line);
      if (res) return res;
    }
    return null;
  }

  if (bot === "cursor") {
    for (let i = 0; i < headerLines.length; i += 1) {
      const res = classifyCursorLine(headerLines[i]!, i === 0);
      if (res) return res;
    }
    return null;
  }

  for (let i = 0; i < headerLines.length; i += 1) {
    const res = classifyGenericBotLine(headerLines[i]!, i === 0);
    if (res) return res;
  }
  return null;
}
