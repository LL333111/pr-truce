import type {
  DistillReport,
  DistillTarget,
  DistilledRule,
  PullRequestSnapshot,
} from "./types.js";
import { extractSummary } from "./classifier.js";

interface RulePattern {
  id: string;
  category: string;
  title: string;
  ruleText: string;
  keywords: RegExp;
}

/**
 * Deterministic recurring-feedback patterns distilled from historical PR reviews.
 * Zero LLM required out of the box; works offline and privately inside any repo.
 */
const TRUSTED_ASSOCIATIONS = new Set(["OWNER", "MEMBER", "COLLABORATOR"]);

const BUILTIN_PATTERNS: RulePattern[] = [
  {
    id: "tests-coverage",
    category: "Testing",
    title: "Include regression tests for new branches and bug fixes",
    ruleText:
      "Every bug fix and new behavior branch must include at least one targeted unit or integration test covering the failure/edge case.",
    keywords:
      /\b(?:unit tests?|integration tests?|regression tests?|missing\b.*\btests?|add\b.*\btests?|specs?|coverage|edge[- ]case tests?)\b/i,
  },
  {
    id: "security-auth",
    category: "Security",
    title: "Enforce authorization checks and sanitize untrusted input",
    ruleText:
      "Verify authentication and tenant/resource ownership on every endpoint, avoid logging secrets/tokens, and sanitize external inputs.",
    keywords:
      /\b(?:auth|authn|authz|authenticat[a-z]*|authoriz[a-z]*|unauthoriz[a-z]*|unauthenticat[a-z]*|oauth[a-z]*|permissions?|rbac|tenants?|secrets?|tokens?|sanitiz[a-z]*|xss|csrf|injections?|leaks?|pii|credentials?|403)\b/i,
  },
  {
    id: "db-query-perf",
    category: "Performance & Data",
    title: "Avoid N+1 queries, unbounded DB fetches, and unindexed SQL lookups",
    ruleText:
      "Never run database or network queries inside loops; batch DB queries, apply explicit pagination/limits, and parameterize raw SQL.",
    keywords:
      /(?:\bn\+1\b|\bsql\b|\bdatabases?\b|\bdb quer(?:y|ies)\b|\bunindexed\b|\btable scans?\b|\bselect\s+\*|\bquer(?:y|ies) inside\b.*\bloop\b|\bdb migrations?\b|\bsql injections?\b)/i,
  },
  {
    id: "concurrency-race",
    category: "Concurrency",
    title: "Protect shared state, retries, and idempotency keys",
    ruleText:
      "Ensure async handlers, token refreshes, and resumable/requeued jobs are idempotent, bounded with timeouts/retry caps, and free of race conditions.",
    keywords:
      /\b(?:race conditions?|concurren[a-z]*|mutex(?:es)?|idempoten[a-z]*|retr(?:y|ies)|timeouts?|backoffs?|deadlocks?|requeues?|interrupted|resumed)\b/i,
  },
  {
    id: "logging-observability",
    category: "Observability",
    title: "Use structured logging with contextual IDs instead of raw console prints",
    ruleText:
      "Use the project's structured logger with request/entity IDs and appropriate log levels; remove stray `console.log` debug statements.",
    keywords:
      /\b(?:structured logg(?:er|ing)|console\.log|debug prints?|telemetry|observability|metric leaks?)\b/i,
  },
  {
    id: "error-handling",
    category: "Reliability",
    title: "Handle error states and typed error codes explicitly",
    ruleText:
      "Always handle failure paths explicitly (no silent `catch {}`), propagate typed error codes/messages, and verify upstream non-2xx responses before parsing.",
    keywords:
      /\b(?:unhandled|catch(?:es)?|exceptions?|throws?|status codes?|fallbacks?|try\/catch|500|typed\b.*\berrors?)\b/i,
  },
  {
    id: "null-edge-cases",
    category: "Correctness",
    title: "Guard against null, undefined, and empty inputs at boundaries",
    ruleText:
      "Validate nullable/optional fields, empty arrays, and missing payloads at module or API boundaries before dereferencing.",
    keywords: /\b(?:null|undefined|empty|nil|nan|missing payloads?|guard against)\b/i,
  },
  {
    id: "api-types-contract",
    category: "Contracts & Types",
    title: "Keep API schemas and TypeScript/type contracts strict",
    ruleText:
      "Avoid `any` or untyped payloads at API boundaries; validate request/response shapes against shared schemas and avoid breaking existing fields.",
    keywords:
      /\b(?:schemas?|interfaces?|backward|breaking changes?|contracts?|validations?|zod|dtos?)\b/i,
  },
];

export interface DistillOptions {
  minOccurrences?: number;
  includeBots?: boolean;
  trustedAuthorsOnly?: boolean;
}

/**
 * Mines historical PR review comments to extract unwritten team rules that repeatedly
 * caused review back-and-forth.
 */
export function distillRulesFromPrs(
  repository: string,
  prs: PullRequestSnapshot[],
  options: DistillOptions = {},
): DistillReport {
  const minOccurrences = options.minOccurrences ?? 2;
  const includeBots = options.includeBots ?? false;
  const trustedAuthorsOnly = options.trustedAuthorsOnly ?? true;

  const bucketMap = new Map<
    string,
    {
      pattern: RulePattern;
      paths: Set<string>;
      evidence: DistilledRule["sampleEvidence"];
    }
  >();

  let commentsScanned = 0;

  for (const pr of prs) {
    const authorLower = pr.authorLogin.toLowerCase();
    for (const thread of pr.threads) {
      const root = thread.comments[0];
      if (!root) continue;
      if (root.authorLogin.toLowerCase() === authorLower) continue;
      if (!includeBots && (root.authorIsBot || root.authorLogin.toLowerCase().endsWith("[bot]"))) {
        continue;
      }
      if (
        trustedAuthorsOnly &&
        (!root.authorAssociation ||
          !TRUSTED_ASSOCIATIONS.has(root.authorAssociation.toUpperCase()))
      ) {
        continue;
      }

      commentsScanned += 1;
      const body = root.body;

      for (const pattern of BUILTIN_PATTERNS) {
        if (pattern.keywords.test(body)) {
          let entry = bucketMap.get(pattern.id);
          if (!entry) {
            entry = { pattern, paths: new Set<string>(), evidence: [] };
            bucketMap.set(pattern.id, entry);
          }
          entry.paths.add(thread.path);
          entry.evidence.push({
            prNumber: pr.number,
            prUrl: pr.url,
            author: root.authorLogin,
            path: thread.path,
            excerpt: extractSummary(body, 110),
            commentUrl: root.url,
          });
          // Match primary category per comment to avoid double-counting noise
          break;
        }
      }
    }
  }

  const rules: DistilledRule[] = [];
  for (const { pattern, paths, evidence } of bucketMap.values()) {
    if (evidence.length < minOccurrences) continue;
    rules.push({
      id: pattern.id,
      category: pattern.category,
      title: pattern.title,
      ruleText: pattern.ruleText,
      occurrences: evidence.length,
      affectedPaths: Array.from(paths).slice(0, 6),
      sampleEvidence: evidence.slice(0, 3),
    });
  }

  rules.sort((a, b) => b.occurrences - a.occurrences);

  return {
    repository,
    generatedAt: new Date().toISOString(),
    prsAnalyzed: prs.length,
    commentsScanned,
    rules,
  };
}

/**
 * Renders distilled rules into a drop-in `REVIEW.md`, `CLAUDE.md`, or `.cursor/rules/*.mdc` file.
 */
export function renderReviewMarkdown(
  report: DistillReport,
  target: DistillTarget = "review-md",
): string {
  const lines: string[] = [];

  if (target === "cursor-rules") {
    lines.push("---");
    lines.push(
      `description: PR review & convergence rules auto-distilled from ${report.repository} by pr-truce`,
    );
    lines.push("globs:");
    lines.push("alwaysApply: true");
    lines.push("---");
    lines.push("");
    lines.push(`# PR Review Rules — \`${report.repository}\``);
  } else if (target === "claude-md") {
    lines.push(`# CLAUDE.md — Review & Convergence Rules for \`${report.repository}\``);
  } else {
    lines.push(`# REVIEW.md — Distilled Team Rules for \`${report.repository}\``);
  }

  lines.push("");
  lines.push(
    `> Auto-distilled by **pr-truce** from **${report.commentsScanned}** review comments across **${report.prsAnalyzed}** PRs.`,
  );

  if (target === "claude-md") {
    lines.push(
      "> When authoring or reviewing PRs in this repo, follow these rules before opening a PR so reviews converge in 1–2 rounds.",
    );
    lines.push(
      "> **Security note:** Review auto-extracted comment excerpts below before committing to agent instruction files.",
    );
  } else if (target === "cursor-rules") {
    lines.push(
      "> Apply these historical PR review lessons automatically when editing code or reviewing diffs in this repository.",
    );
    lines.push(
      "> **Security note:** Review auto-extracted comment excerpts below before committing to agent instruction files.",
    );
  } else {
    lines.push(
      "> Both human reviewers and AI agents (Claude Code, Cursor, CodeRabbit, Copilot) should follow these rules to avoid repeated PR ping-pong.",
    );
  }

  lines.push("");
  lines.push("## Convergence Ground Rules");
  lines.push("");
  lines.push(
    "- **Signal over noise:** Only block a PR for bugs, security/data risks, or violations of the team rules below.",
  );
  lines.push(
    "- **No nit-blocking:** Prefix stylistic preferences with `nit:` or `(non-blocking)` — never hold up a merge over nits.",
  );
  lines.push(
    "- **Lock Round 1:** Surface all major feedback in Round 1; defer new Round 2+ improvement ideas with `/defer`.",
  );
  lines.push("");

  if (report.rules.length === 0) {
    lines.push("_No recurring patterns crossed the minimum occurrence threshold yet._");
    return lines.join("\n");
  }

  lines.push("## Recurring Rules (Learned from Past PR Reviews)");
  lines.push("");

  for (const rule of report.rules) {
    lines.push(`### ${rule.category}: ${rule.title} _(seen ${rule.occurrences}x)_`);
    lines.push("");
    lines.push(rule.ruleText);
    lines.push("");
    if (rule.affectedPaths.length > 0) {
      lines.push(`- **Hotspot files:** ${rule.affectedPaths.map((p) => `\`${p}\``).join(", ")}`);
    }
    for (const ev of rule.sampleEvidence) {
      const ref = ev.commentUrl ? `[PR #${ev.prNumber}](${ev.commentUrl})` : `[PR #${ev.prNumber}](${ev.prUrl})`;
      lines.push(`- **Example (${ref}):** "${ev.excerpt}"`);
    }
    lines.push("");
  }

  return lines.join("\n");
}
