import { execSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  DEFAULT_CONFIG,
  distillRulesFromPrs,
  evaluateConvergence,
  generateAuditReport,
  mergeConfig,
  renderAuditMarkdown,
  renderAuditSvg,
  renderAuditTerminal,
  renderConfigTemplate,
  renderDashboard,
  renderReviewMarkdown,
  renderWorkflowTemplate,
} from "../core/index.js";
import type { DistillTarget } from "../core/index.js";
import { GitHubClient } from "../github/client.js";
import { buildDemoPullRequests } from "./demo-data.js";

function printHelp(): void {
  console.log(`
🛡️  pr-truce — End 12-round PR ping-pong

Usage:
  pr-truce audit <owner/repo> [options]     Diagnose PR review ping-pong in a GitHub repo
  pr-truce distill <owner/repo> [options]   Distill recurring PR review comments into team rules
  pr-truce init [options]                   Scaffold .github/workflows/pr-truce.yml & config
  pr-truce demo [options]                   Run an instant offline showcase (audit + dashboard + distill)

Audit Options:
  --limit <n>          Number of recent PRs to analyze (default: 30)
  --max-rounds <n>     Ping-pong threshold in rounds (default: 3)
  --format <type>      Output format: terminal | markdown | svg | json (default: terminal)
  --theme <mode>       SVG card theme: dark | light (default: dark)
  --out <file>         Save report to a file
  --no-color           Disable ANSI colors in terminal output

Distill Options:
  --limit <n>          Number of recent PRs to scan (default: 50)
  --min-occurrences <n> Minimum times a pattern must appear (default: 2)
  --target <format>    Target format: review-md | claude-md | cursor-rules (default: review-md)
  --include-bots       Include AI/bot comments when distilling rules
  --out <file>         Write generated rules file to disk

Init Options:
  --dir <path>         Target repository directory (default: current directory)
  --max-rounds <n>     Circuit breaker threshold in rounds (default: 3)
  --ref <tag>          GitHub Action version tag (default: v0.1.0)
  --force              Overwrite existing workflow/config files

Demo Options:
  --format <type>      terminal | svg (default: terminal)
  --theme <mode>       dark | light (for --format svg)
  --out <file>         Save demo SVG output to a file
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

interface ParsedArgs {
  command: string;
  target?: string;
  flags: Record<string, string | boolean>;
}

function parseArgs(argv: string[]): ParsedArgs {
  const args = argv.slice(2);
  const command = args[0] ?? "help";
  const flags: Record<string, string | boolean> = {};
  let target: string | undefined;

  for (let i = 1; i < args.length; i += 1) {
    const arg = args[i]!;
    if (arg.startsWith("--")) {
      const eqIdx = arg.indexOf("=");
      if (eqIdx !== -1) {
        flags[arg.slice(2, eqIdx)] = arg.slice(eqIdx + 1);
      } else {
        const key = arg.slice(2);
        const next = args[i + 1];
        if (next && !next.startsWith("--")) {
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
  const limit = Number.parseInt(String(flags.limit ?? "30"), 10) || 30;
  const maxRounds = Number.parseInt(String(flags["max-rounds"] ?? "3"), 10) || 3;
  const format = String(flags.format ?? "terminal").toLowerCase();
  const theme = String(flags.theme ?? "dark").toLowerCase() === "light" ? "light" : "dark";
  const useColor = flags["no-color"] !== true && Boolean(process.stdout.isTTY);
  const outFile = typeof flags.out === "string" ? flags.out : undefined;

  const token = resolveToken();
  if (!token) {
    console.error(
      "ℹ️  No GITHUB_TOKEN detected — using unauthenticated REST fallback (capped at 15 PRs). Set GITHUB_TOKEN or run `gh auth login` for faster full audits.",
    );
  }

  const client = new GitHubClient({ token });
  console.error(`🔍 Auditing up to ${limit} recent PRs in ${owner}/${repo}...`);

  const prs = await client.fetchRecentPullRequests(owner, repo, limit);
  const config = mergeConfig({ max_rounds: maxRounds });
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
    mkdirSync(dirname(resolve(outFile)), { recursive: true });
    writeFileSync(outFile, output, "utf8");
    console.error(`✅ Saved audit report to ${outFile}`);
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
  const limit = Number.parseInt(String(flags.limit ?? "50"), 10) || 50;
  const minOccurrences = Number.parseInt(String(flags["min-occurrences"] ?? "2"), 10) || 2;
  const includeBots = flags["include-bots"] === true;
  const distillTarget = parseDistillTarget(flags.target);
  const outFile = typeof flags.out === "string" ? flags.out : undefined;

  const token = resolveToken();
  const client = new GitHubClient({ token });
  console.error(`🧪 Scanning up to ${limit} recent PRs in ${owner}/${repo} for recurring review rules...`);

  const prs = await client.fetchRecentPullRequests(owner, repo, limit);
  const report = distillRulesFromPrs(`${owner}/${repo}`, prs, { minOccurrences, includeBots });
  const markdown = renderReviewMarkdown(report, distillTarget);

  if (outFile) {
    mkdirSync(dirname(resolve(outFile)), { recursive: true });
    writeFileSync(outFile, markdown, "utf8");
    console.error(`✅ Distilled ${report.rules.length} recurring rule(s) into ${outFile}`);
  } else {
    console.log(markdown);
  }
}

function runInit(flags: Record<string, string | boolean>): void {
  const targetDir = resolve(typeof flags.dir === "string" ? flags.dir : process.cwd());
  const maxRounds = Number.parseInt(String(flags["max-rounds"] ?? "3"), 10) || 3;
  const actionRef = typeof flags.ref === "string" ? flags.ref : "v0.1.0";
  const force = flags.force === true;

  const files = [
    {
      relPath: ".github/workflows/pr-truce.yml",
      content: renderWorkflowTemplate({ actionRef, maxRounds }),
    },
    {
      relPath: ".github/pr-truce.yml",
      content: renderConfigTemplate({ actionRef, maxRounds }),
    },
  ];

  let written = 0;
  for (const file of files) {
    const absPath = join(targetDir, file.relPath);
    if (existsSync(absPath) && !force) {
      console.log(`⏭️  Skipped ${file.relPath} (already exists — pass --force to overwrite)`);
      continue;
    }
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, file.content, "utf8");
    console.log(`✅ Created ${file.relPath}`);
    written += 1;
  }

  console.log("");
  if (written > 0) {
    console.log("🛡️  PR Truce initialized! Next 2 steps:");
  } else {
    console.log("🛡️  PR Truce files already present. Remember these 2 GitHub settings:");
  }
  console.log("  1. Commit and push `.github/workflows/pr-truce.yml` and `.github/pr-truce.yml`.");
  console.log(
    "  2. In GitHub → Settings → Branches → Branch protection rules, require status check `PR Truce Gate`.",
  );
}

function runDemo(flags: Record<string, string | boolean>): void {
  const format = String(flags.format ?? "terminal").toLowerCase();
  const theme = String(flags.theme ?? "dark").toLowerCase() === "light" ? "light" : "dark";
  const outFile = typeof flags.out === "string" ? flags.out : undefined;
  const useColor = flags["no-color"] !== true && Boolean(process.stdout.isTTY);
  const prs = buildDemoPullRequests();
  const config = DEFAULT_CONFIG;

  const auditReport = generateAuditReport("acme/payments-api", prs, config);
  if (format === "svg") {
    const svg = renderAuditSvg(auditReport, { theme });
    if (outFile) {
      mkdirSync(dirname(resolve(outFile)), { recursive: true });
      writeFileSync(outFile, svg, "utf8");
      console.error(`✅ Saved demo audit SVG card to ${outFile}`);
    } else {
      console.log(svg);
    }
    return;
  }

  // 1. Audit Report
  console.log(renderAuditTerminal(auditReport, useColor));

  // 2. Live Sticky PR Dashboard for PR #412 (the tripped circuit-breaker PR)
  const pr412 = prs[0]!;
  const state = evaluateConvergence(pr412, config);
  console.log("═".repeat(72));
  console.log("📋 Sample Sticky PR Dashboard (PR #412 — Circuit Breaker Tripped)");
  console.log("═".repeat(72));
  console.log(renderDashboard(state, config));

  // 3. Distilled REVIEW.md preview
  const distilled = distillRulesFromPrs("acme/payments-api", prs, { minOccurrences: 2 });
  console.log("═".repeat(72));
  console.log(`🧪 Sample Distilled REVIEW.md (${distilled.rules.length} recurring rules extracted)`);
  console.log("═".repeat(72));
  console.log(renderReviewMarkdown(distilled));
}

async function main(): Promise<void> {
  const { command, target, flags } = parseArgs(process.argv);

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

main().catch((err) => {
  console.error(`❌ Error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
