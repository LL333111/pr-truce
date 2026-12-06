import { execSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_ACTION_REF,
  DEFAULT_CONFIG,
  distillRulesFromPrs,
  evaluateConvergence,
  generateAuditReport,
  mergeConfig,
  parseConfigYaml,
  renderAuditMarkdown,
  renderAuditSvg,
  renderAuditTerminal,
  renderConfigTemplate,
  renderDashboard,
  renderReviewMarkdown,
  renderWorkflowTemplate,
} from "../core/index.js";
import type { ActionMode, DistillTarget } from "../core/index.js";
import { GitHubClient } from "../github/client.js";
import { buildDemoPullRequests } from "./demo-data.js";

function writeOutFile(outFile: string, content: string, force: boolean): void {
  const absPath = resolve(outFile);
  if (existsSync(absPath) && !force) {
    throw new Error(`Refusing to overwrite existing file '${outFile}'. Pass --force to overwrite.`);
  }
  mkdirSync(dirname(absPath), { recursive: true });
  writeFileSync(absPath, content, "utf8");
}

function printHelp(): void {
  console.log(`
pr-truce — one Must-fix list from AI and human PR review comments

Usage:
  pr-truce audit <owner/repo> [options]     Diagnose PR review ping-pong in a GitHub repo
  pr-truce distill <owner/repo> [options]   Distill recurring PR review comments into team rules
  pr-truce init [options]                   Scaffold .github/workflows/pr-truce.yml & config
  pr-truce demo [options]                   Run an offline showcase (audit + dashboard + distill)

Audit Options:
  --limit <n>          Number of recent PRs to analyze (default: 30, or 100 with --since)
  --since <when>       Only PRs created in a window: 30d, 2w, or a date like 2026-11-01
  --max-rounds <n>     Ping-pong threshold in rounds (default: repo config or 3)
  --format <type>      Output format: terminal | markdown | svg | json (default: terminal)
  --theme <mode>       SVG card theme: dark | light (default: dark)
  --out <file>         Save report to a file
  --force              Overwrite existing output file
  --no-color           Disable ANSI colors in terminal output

Distill Options:
  --limit <n>          Number of recent PRs to scan (default: 50, or 100 with --since)
  --since <when>       Only PRs created in a window: 30d, 2w, or a date like 2026-11-01
  --min-occurrences <n> Minimum times a pattern must appear (default: 2)
  --target <format>    Target format: review-md | claude-md | cursor-rules (default: review-md)
  --include-bots       Include AI/bot comments when distilling rules
  --include-external   Include comments from non-member/external commenters
  --out <file>         Write generated rules file to disk
  --force              Overwrite existing output file

Init Options:
  --dir <path>         Target repository directory (default: current directory)
  --mode <mode>        Action mode: summary | gate (default: summary)
  --defer              Also grant issues:write in workflow for /defer issue creation
  --max-rounds <n>     Circuit breaker threshold in rounds (default: 3)
  --ref <tag>          GitHub Action version tag (default: ${DEFAULT_ACTION_REF})
  --force              Overwrite existing workflow/config files

Demo Options:
  --format <type>      terminal | svg (default: terminal)
  --theme <mode>       dark | light (for --format svg)
  --out <file>         Save demo SVG output to a file
  --force              Overwrite existing output file
  --no-color           Disable ANSI colors in terminal output

Auth:
  Uses GITHUB_TOKEN, GH_TOKEN, or \`gh auth token\` automatically.
  Public repos also work without a token (up to 15 recent PRs via REST fallback).
`);
}

function resolveToken(): string | undefined {
  const envToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (envToken && envToken.trim().length > 0) return envToken.trim();

  try {
    const out = execSync("gh auth token", {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
      timeout: 3000,
    }).trim();
    if (out.length > 0) return out;
  } catch {
    // gh CLI not installed or not logged in — gracefully continue
  }
  return undefined;
}

export interface ParsedArgs {
  command: string;
  target?: string;
  flags: Record<string, string | boolean>;
}

const BOOLEAN_FLAGS = new Set([
  "force",
  "no-color",
  "include-bots",
  "include-external",
  "defer",
  "help",
]);

export function parsePositiveInt(raw: string | boolean | undefined, fallback: number): number {
  if (typeof raw !== "string") return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

/**
 * Parses `--since`: a relative window (`30d`, `2w`) or a calendar date (`2026-11-01`, UTC).
 * Returns the cutoff in epoch ms, or undefined when the flag is absent. Invalid values throw.
 */
export function parseSince(raw: string | boolean | undefined, now = Date.now()): number | undefined {
  if (raw === undefined) return undefined;
  const value = typeof raw === "string" ? raw.trim() : "";
  const rel = value.match(/^(\d+)\s*([dw])$/i);
  if (rel && Number(rel[1]) > 0) {
    const days = Number(rel[1]) * (rel[2]!.toLowerCase() === "w" ? 7 : 1);
    return now - days * 24 * 60 * 60 * 1000;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const ms = Date.parse(`${value}T00:00:00Z`);
    if (!Number.isNaN(ms)) return ms;
  }
  throw new Error(`Invalid --since value '${typeof raw === "string" ? raw : ""}'. Use e.g. 30d, 2w, or 2026-11-01.`);
}

/** Keeps PRs created at or after the cutoff (no cutoff keeps everything). */
export function filterPrsSince<T extends { createdAt: string }>(prs: T[], cutoffMs: number | undefined): T[] {
  if (cutoffMs === undefined) return prs;
  return prs.filter((pr) => Date.parse(pr.createdAt) >= cutoffMs);
}

function describeSince(cutoffMs: number): string {
  return `created since ${new Date(cutoffMs).toISOString().slice(0, 10)}`;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const args = argv.slice(2);
  const command = args[0] ?? "help";
  const flags: Record<string, string | boolean> = {};
  let target: string | undefined;

  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i]!;
    if (arg === "-h") {
      flags.help = true;
    } else if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const key = arg.slice(2);
        const next = args[i + 1];
        if (!BOOLEAN_FLAGS.has(key) && next && !next.startsWith("--")) {
          flags[key] = next;
          i += 1;
        } else {
          flags[key] = true;
        }
      }
    } else if (!target) {
      target = arg;
    }
  }

  return { command, target, flags };
}

function parseRepoSlug(slug?: string): { owner: string; repo: string } {
  if (!slug || !slug.includes("/")) {
    throw new Error("Expected repository in <owner/repo> format, e.g. `pr-truce audit vercel/next.js`");
  }
  const clean = slug.replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/\/$/, "");
  const parts = clean.split("/");
  if (parts.length < 2 || !parts[0] || !parts[1]) {
    throw new Error(`Invalid repository slug: "${slug}". Expected <owner/repo>.`);
  }
  return { owner: parts[0], repo: parts[1] };
}

async function runAudit(target: string | undefined, flags: Record<string, string | boolean>): Promise<void> {
  const { owner, repo } = parseRepoSlug(target);
  const since = parseSince(flags.since);
  const limit = parsePositiveInt(flags.limit, since === undefined ? 30 : 100);
  const maxRoundsFlag = flags["max-rounds"];
  const explicitMaxRounds =
    typeof maxRoundsFlag === "string" ? parsePositiveInt(maxRoundsFlag, 0) : undefined;
  const format = String(flags.format ?? "terminal").toLowerCase();
  const theme = String(flags.theme ?? "dark").toLowerCase() === "light" ? "light" : "dark";
  const useColor = flags["no-color"] !== true && Boolean(process.stdout.isTTY);
  const outFile = typeof flags.out === "string" ? flags.out : undefined;
  const force = flags.force === true;

  const token = resolveToken();
  if (!token) {
    console.error(
      "note: no GITHUB_TOKEN detected; using unauthenticated REST fallback (capped at 15 PRs). Set GITHUB_TOKEN or run `gh auth login` for full audits.",
    );
  }

  const client = new GitHubClient({ token });
  console.error(
    `Auditing up to ${limit} recent PRs${since === undefined ? "" : ` ${describeSince(since)}`} in ${owner}/${repo}...`,
  );

  const [fetchedPrs, repoConfigRaw] = await Promise.all([
    client.fetchRecentPullRequests(owner, repo, limit),
    client.fetchFileContent(owner, repo, ".github/pr-truce.yml").catch(() => null),
  ]);

  const prs = filterPrsSince(fetchedPrs, since);
  let config = repoConfigRaw ? parseConfigYaml(repoConfigRaw) : mergeConfig();
  if (explicitMaxRounds && Number.isFinite(explicitMaxRounds) && explicitMaxRounds >= 1) {
    config = { ...config, max_rounds: explicitMaxRounds };
  }
  const report = generateAuditReport(`${owner}/${repo}`, prs, config);

  let output: string;
  if (format === "markdown" || format === "md") {
    output = renderAuditMarkdown(report);
  } else if (format === "svg") {
    output = renderAuditSvg(report, { theme });
  } else if (format === "json") {
    output = JSON.stringify(report, null, 2);
  } else {
    output = renderAuditTerminal(report, useColor);
  }

  if (outFile) {
    writeOutFile(outFile, output, force);
    console.error(`Saved audit report to ${outFile}`);
  } else {
    console.log(output);
  }
}

function parseDistillTarget(raw: unknown): DistillTarget {
  const normalized = String(raw ?? "review-md").toLowerCase().trim();
  if (normalized === "claude-md" || normalized === "claude") return "claude-md";
  if (normalized === "cursor-rules" || normalized === "cursor" || normalized === "mdc") {
    return "cursor-rules";
  }
  return "review-md";
}

async function runDistill(target: string | undefined, flags: Record<string, string | boolean>): Promise<void> {
  const { owner, repo } = parseRepoSlug(target);
  const since = parseSince(flags.since);
  const limit = parsePositiveInt(flags.limit, since === undefined ? 50 : 100);
  const minOccurrences = parsePositiveInt(flags["min-occurrences"], 2);
  const includeBots = flags["include-bots"] === true;
  const trustedAuthorsOnly = flags["include-external"] !== true;
  const distillTarget = parseDistillTarget(flags.target);
  const outFile = typeof flags.out === "string" ? flags.out : undefined;
  const force = flags.force === true;

  const token = resolveToken();
  const client = new GitHubClient({ token });
  console.error(
    `Scanning up to ${limit} recent PRs${since === undefined ? "" : ` ${describeSince(since)}`} in ${owner}/${repo} for recurring review rules...`,
  );

  const prs = filterPrsSince(await client.fetchRecentPullRequests(owner, repo, limit), since);
  const report = distillRulesFromPrs(`${owner}/${repo}`, prs, {
    minOccurrences,
    includeBots,
    trustedAuthorsOnly,
  });
  const markdown = renderReviewMarkdown(report, distillTarget);

  if (outFile) {
    writeOutFile(outFile, markdown, force);
    console.error(`Distilled ${report.rules.length} recurring rule(s) into ${outFile}`);
  } else {
    console.log(markdown);
  }
}

function runInit(flags: Record<string, string | boolean>): void {
  const targetDir = resolve(typeof flags.dir === "string" ? flags.dir : process.cwd());
  const maxRounds = parsePositiveInt(flags["max-rounds"], 3);
  const actionRef = typeof flags.ref === "string" ? flags.ref : DEFAULT_ACTION_REF;
  const mode: ActionMode = String(flags.mode ?? "summary").toLowerCase() === "gate" ? "gate" : "summary";
  const enableDefer = flags.defer === true;
  const force = flags.force === true;

  const files = [
    {
      relPath: ".github/workflows/pr-truce.yml",
      content: renderWorkflowTemplate({ actionRef, maxRounds, mode, enableDefer }),
    },
    {
      relPath: ".github/pr-truce.yml",
      content: renderConfigTemplate({ actionRef, maxRounds, mode, enableDefer }),
    },
  ];

  let written = 0;
  for (const file of files) {
    const absPath = join(targetDir, file.relPath);
    if (existsSync(absPath) && !force) {
      console.log(`skip  ${file.relPath} (already exists; pass --force to overwrite)`);
      continue;
    }
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, file.content, "utf8");
    console.log(`write ${file.relPath}`);
    written += 1;
  }

  console.log("");
  if (written > 0) {
    console.log(`Initialized pr-truce (mode: ${mode}). Next steps:`);
  } else {
    console.log("pr-truce files already present. Next steps:");
  }
  console.log("  1. Commit and push .github/workflows/pr-truce.yml and .github/pr-truce.yml.");
  console.log("  2. Comment `/truce` on any open PR to see your first review summary immediately.");
  if (mode === "summary") {
    console.log(
      "  3. Optional later: uncomment `issues: write` for `/defer`, or set `mode: gate` + require `PR Truce Gate`.",
    );
  } else {
    console.log(
      "  3. In GitHub Settings -> Branches -> Branch protection rules, require status check `PR Truce Gate`.",
    );
  }
}

function runDemo(flags: Record<string, string | boolean>): void {
  const format = String(flags.format ?? "terminal").toLowerCase();
  const theme = String(flags.theme ?? "dark").toLowerCase() === "light" ? "light" : "dark";
  const outFile = typeof flags.out === "string" ? flags.out : undefined;
  const force = flags.force === true;
  const useColor = flags["no-color"] !== true && Boolean(process.stdout.isTTY);
  const prs = buildDemoPullRequests();
  const config = DEFAULT_CONFIG;

  const auditReport = generateAuditReport("acme/payments-api", prs, config);
  if (format === "svg") {
    const svg = renderAuditSvg(auditReport, { theme });
    if (outFile) {
      writeOutFile(outFile, svg, force);
      console.error(`Saved demo audit SVG card to ${outFile}`);
    } else {
      console.log(svg);
    }
    return;
  }

  // 1. Audit Report
  console.log(renderAuditTerminal(auditReport, useColor));

  // 2. Live Sticky PR Dashboard for PR #412
  const pr412 = prs[0]!;
  const state = evaluateConvergence(pr412, config);
  console.log("─".repeat(72));
  console.log("Sample PR Status Comment (PR #412 — Must-fix summary)");
  console.log("─".repeat(72));
  console.log(renderDashboard(state, config));

  // 3. Distilled REVIEW.md preview
  const distilled = distillRulesFromPrs("acme/payments-api", prs, { minOccurrences: 2 });
  console.log("─".repeat(72));
  console.log(`Sample Distilled REVIEW.md (${distilled.rules.length} recurring rules)`);
  console.log("─".repeat(72));
  console.log(renderReviewMarkdown(distilled));
}

async function main(): Promise<void> {
  const { command, target, flags } = parseArgs(process.argv);

  // `pr-truce <command> --help` prints help instead of running the command (init would write files).
  if (flags.help) {
    printHelp();
    return;
  }

  switch (command) {
    case "audit":
      await runAudit(target, flags);
      break;
    case "distill":
      await runDistill(target, flags);
      break;
    case "init":
      runInit(flags);
      break;
    case "demo":
      runDemo(flags);
      break;
    case "help":
    case "--help":
    case "-h":
      printHelp();
      break;
    default:
      console.error(`Unknown command: "${command}"`);
      printHelp();
      process.exitCode = 1;
  }
}

function canonicalPath(p: string): string {
  try {
    return typeof realpathSync.native === "function" ? realpathSync.native(p) : realpathSync(p);
  } catch {
    return resolve(p);
  }
}

function isDirectEntrypoint(): boolean {
  if (typeof process.argv[1] !== "string") return false;
  const entry = canonicalPath(process.argv[1]);
  const self = canonicalPath(fileURLToPath(import.meta.url));
  return process.platform === "win32"
    ? entry.toLowerCase() === self.toLowerCase()
    : entry === self;
}

if (isDirectEntrypoint()) {
  main().catch((err) => {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
}
