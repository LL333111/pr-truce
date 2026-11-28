import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DASHBOARD_MARKER,
  evaluateConvergence,
  mergeConfig,
  parseConfigYaml,
  renderDashboard,
  type TruceConfig,
} from "../core/index.js";
import { GitHubClient } from "../github/client.js";

function getInput(name: string, fallback = ""): string {
  const key = `INPUT_${name.replace(/ /g, "_").toUpperCase()}`;
  return (process.env[key] ?? fallback).trim();
}

function setOutput(name: string, value: string): void {
  const outputPath = process.env.GITHUB_OUTPUT;
  if (!outputPath) return;
  appendFileSync(outputPath, `${name}=${value}\n`, "utf8");
}

function loadConfig(configPath: string, maxRoundsOverride?: string): TruceConfig {
  const workspace = process.env.GITHUB_WORKSPACE ?? process.cwd();
  const fullPath = resolve(workspace, configPath);

  let config: TruceConfig;
  if (existsSync(fullPath)) {
    const raw = readFileSync(fullPath, "utf8");
    config = parseConfigYaml(raw);
    console.log(`[pr-truce] Loaded config from ${configPath}`);
  } else {
    config = mergeConfig();
    console.log(`[pr-truce] No config at ${configPath}; using built-in defaults.`);
  }

  if (maxRoundsOverride) {
    const parsed = Number.parseInt(maxRoundsOverride, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      config = { ...config, max_rounds: parsed };
    }
  }

  return config;
}

const DEFER_CMD_RE = /(?:^|\n)\s*\/defer(?:\s+(.*))?/i;

/* eslint-disable @typescript-eslint/no-explicit-any */
function readEventPayload(): any {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath || !existsSync(eventPath)) {
    throw new Error("GITHUB_EVENT_PATH is missing or unreadable.");
  }
  return JSON.parse(readFileSync(eventPath, "utf8"));
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export async function runAction(): Promise<void> {
  const token = getInput("github-token") || process.env.GITHUB_TOKEN || "";
  const configPath = getInput("config-path", ".github/pr-truce.yml");
  const maxRoundsOverride = getInput("max-rounds");
  const dryRun = getInput("dry-run", "false").toLowerCase() === "true";

  if (!token) {
    throw new Error("Missing GitHub token. Pass `github-token: ${{ secrets.GITHUB_TOKEN }}`.");
  }

  const eventName = process.env.GITHUB_EVENT_NAME ?? "";
  const payload = readEventPayload();

  // Ignore comments authored by PR Truce / GitHub Actions itself to prevent self-trigger loops
  const commentAuthorType: string | undefined = payload.comment?.user?.type;
  const commentBody: string = payload.comment?.body ?? "";
  if (
    (eventName === "issue_comment" || eventName === "pull_request_review_comment") &&
    (commentBody.includes(DASHBOARD_MARKER) ||
      (commentAuthorType === "Bot" && commentBody.includes("PR Truce")))
  ) {
    console.log("[pr-truce] Ignoring own bot comment event.");
    return;
  }

  // Skip plain issue comments that aren't on a PR
  if (eventName === "issue_comment" && !payload.issue?.pull_request) {
    console.log("[pr-truce] Skipping non-PR issue comment.");
    return;
  }

  const prNumber: number | undefined = payload.pull_request?.number ?? payload.issue?.number;
  const repoFullName: string | undefined =
    payload.repository?.full_name ?? process.env.GITHUB_REPOSITORY;

  if (!prNumber || !repoFullName || !repoFullName.includes("/")) {
    throw new Error(
      `Could not determine PR number (${prNumber}) or repository (${repoFullName}) from event '${eventName}'.`,
    );
  }

  const [owner, repo] = repoFullName.split("/") as [string, string];
  const config = loadConfig(configPath, maxRoundsOverride);
  const client = new GitHubClient({ token });

  // Fetch initial snapshot
  let pr = await client.fetchPullRequestSnapshot(owner, repo, prNumber);

  // Handle `/defer [optional title]` on a review comment thread
  if (
    eventName === "pull_request_review_comment" &&
    payload.action === "created" &&
    config.defer.enabled
  ) {
    const deferMatch = commentBody.match(DEFER_CMD_RE);
    if (deferMatch) {
      const commentId = String(payload.comment?.id ?? "");
      const targetThread = pr.threads.find((t) =>
        t.comments.some((c) => c.id === commentId),
      );

      if (targetThread && !targetThread.isResolved) {
        const customTitle = deferMatch[1]?.trim();
        const requester = payload.comment?.user?.login ?? pr.authorLogin;

        if (dryRun) {
          console.log(`[pr-truce] [dry-run] Would defer thread ${targetThread.id} to issue.`);
        } else {
          const issue = await client.createDeferIssue(
            owner,
            repo,
            prNumber,
            pr.url,
            targetThread,
            requester,
            customTitle,
            config.defer.issue_labels,
          );

          let resolved = false;
          if (config.defer.resolve_thread && targetThread.id.startsWith("PRRT_")) {
            resolved = await client
              .resolveReviewThread(targetThread.id)
              .then(() => true)
              .catch((err) => {
                console.warn(
                  `[pr-truce] Auto-resolve skipped (default GITHUB_TOKEN cannot call resolveReviewThread; pass a PAT to auto-resolve): ${String(err)}`,
                );
                return false;
              });
          }

          const rootCommentId = Number.parseInt(targetThread.comments[0]?.id ?? commentId, 10);
          if (Number.isFinite(rootCommentId)) {
            const resolveNote = resolved
              ? "Thread automatically resolved so this PR can converge."
              : "Marked deferred (non-blocking) by PR Truce Gate — feel free to click **Resolve conversation**.";
            await client
              .replyToReviewComment(
                owner,
                repo,
                prNumber,
                rootCommentId,
                `✅ Deferred to follow-up issue #${issue.number} (${issue.url}). ${resolveNote}`,
              )
              .catch((err) => console.warn(`[pr-truce] Could not reply to thread: ${String(err)}`));
          }

          console.log(
            `[pr-truce] Deferred thread ${targetThread.id} -> #${issue.number} (auto-resolved=${resolved})`,
          );
          // Refresh PR snapshot so dashboard & gate immediately reflect the resolved thread
          pr = await client.fetchPullRequestSnapshot(owner, repo, prNumber);
        }
      }
    }
  }

  // Evaluate convergence state machine
  const state = evaluateConvergence(pr, config);
  const dashboardMarkdown = renderDashboard(state, config);

  console.log(
    `[pr-truce] PR #${pr.number}: Round ${state.currentRound}/${state.maxRounds} | Blocking: ${state.unresolvedBlocking.length} | Nits: ${state.unresolvedNonBlocking.length} | Breaker: ${state.circuitBreaker.tripped} | Gate: ${state.gate.passed ? "PASS" : "FAIL"}`,
  );

  if (dryRun) {
    console.log("\n--- DRY RUN DASHBOARD ---\n" + dashboardMarkdown + "\n-------------------------\n");
  } else {
    // 1. Update single sticky dashboard comment
    await client.upsertStickyDashboard(owner, repo, prNumber, dashboardMarkdown, DASHBOARD_MARKER);

    // 2. Sync circuit-breaker label (needs-sync)
    await client.syncLabel(
      owner,
      repo,
      prNumber,
      config.circuit_breaker.label,
      state.circuitBreaker.tripped,
      pr.labels,
    );

    // 3. Emit native GitHub Check Run (`PR Truce Gate`)
    await client
      .upsertCheckRun(owner, repo, pr.headSha, state.gate)
      .catch((err) =>
        console.warn(
          `[pr-truce] Check Run skipped (grant 'checks: write' permission to enable required status gate): ${String(err)}`,
        ),
      );
  }

  // Set GitHub Action outputs
  setOutput("round", String(state.currentRound));
  setOutput("blocking-count", String(state.unresolvedBlocking.length));
  setOutput("non-blocking-count", String(state.unresolvedNonBlocking.length));
  setOutput("circuit-breaker-tripped", String(state.circuitBreaker.tripped));
  setOutput("gate-passed", String(state.gate.passed));
  setOutput("waiting-on", state.attention.waitingOn);
}

// Execute when run directly as GitHub Action entrypoint
runAction().catch((err) => {
  console.error(`[pr-truce] Fatal error: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
