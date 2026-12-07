import { appendFileSync, existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  DASHBOARD_MARKER,
  DEFER_ERROR_MARKER,
  evaluateConvergence,
  formatDeferReceiptMarker,
  inspectThreadDeferState,
  isAuthorizedToDefer,
  isBotAccount,
  isKnownBot,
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

async function loadTrustedConfig(
  client: GitHubClient,
  owner: string,
  repo: string,
  baseRef: string | undefined,
  configPath: string,
  maxRoundsOverride?: string,
  modeOverride?: string,
): Promise<TruceConfig> {
  let config: TruceConfig;
  if (baseRef) {
    const raw = await client.fetchFileContent(owner, repo, configPath, baseRef);
    if (raw !== null) {
      try {
        config = parseConfigYaml(raw, undefined, { strict: true });
      } catch (err) {
        throw new Error(
          `Failed to parse ${configPath} on base ref '${baseRef}': ${err instanceof Error ? err.message : String(err)}`,
        );
      }
      console.log(`[pr-truce] Loaded config from ${configPath} on base ref '${baseRef}'`);
    } else {
      config = mergeConfig();
      console.log(
        `[pr-truce] No config at ${configPath} on base ref '${baseRef}'; using built-in defaults.`,
      );
    }
  } else {
    config = mergeConfig();
    console.log("[pr-truce] PR baseRef unavailable; using built-in config defaults.");
  }

  // Workflow inputs fail closed too: a typo must not silently fall back to summary mode / defaults.
  const mode = modeOverride?.trim();
  if (mode) {
    if (mode !== "summary" && mode !== "gate") {
      throw new Error(`Invalid action input 'mode': expected summary | gate, got '${mode}'.`);
    }
    config = { ...config, mode };
  }

  const maxRounds = maxRoundsOverride?.trim();
  if (maxRounds) {
    if (!/^\d+$/.test(maxRounds) || Number.parseInt(maxRounds, 10) < 1) {
      throw new Error(`Invalid action input 'max-rounds': expected an integer >= 1, got '${maxRounds}'.`);
    }
    config = { ...config, max_rounds: Number.parseInt(maxRounds, 10) };
  }

  return config;
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("(403)") || msg.toLowerCase().includes("resource not accessible");
}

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
  const modeOverride = getInput("mode").toLowerCase();
  const maxRoundsOverride = getInput("max-rounds");
  const dryRun = getInput("dry-run", "false").toLowerCase() === "true";

  if (!token) {
    throw new Error("Missing GitHub token. Pass `github-token: ${{ secrets.GITHUB_TOKEN }}`.");
  }

  const eventName = process.env.GITHUB_EVENT_NAME ?? "";
  const payload = readEventPayload();

  // Ignore comments authored by PR Truce itself to prevent self-trigger loops
  const commentBody: string = payload.comment?.body ?? "";
  if (
    (eventName === "issue_comment" || eventName === "pull_request_review_comment") &&
    (commentBody.includes(DASHBOARD_MARKER) ||
      commentBody.includes(DEFER_ERROR_MARKER) ||
      commentBody.includes("<!-- pr-truce:deferred"))
  ) {
    console.log("[pr-truce] Ignoring own bot comment event.");
    return;
  }

  // Skip plain issue comments that aren't on a PR
  if (eventName === "issue_comment" && !payload.issue?.pull_request) {
    console.log("[pr-truce] Skipping non-PR issue comment.");
    return;
  }

  const isSweep = eventName === "schedule" || eventName === "workflow_dispatch";
  const prNumber: number | undefined = payload.pull_request?.number ?? payload.issue?.number;
  const repoFullName: string | undefined =
    payload.repository?.full_name ?? process.env.GITHUB_REPOSITORY;

  if ((!isSweep && !prNumber) || !repoFullName || !repoFullName.includes("/")) {
    throw new Error(
      `Could not determine PR number (${prNumber}) or repository (${repoFullName}) from event '${eventName}'.`,
    );
  }

  const [owner, repo] = repoFullName.split("/") as [string, string];
  const client = new GitHubClient({ token });

  // The identity PR Truce posts as; only its own receipts are trusted. `GET /user` works for PATs,
  // but a GitHub App installation token gets 403, so App users name their bot via `bot-login`.
  const botLoginInput = getInput("bot-login").trim();
  const trustedActorLogin =
    botLoginInput || (await client.fetchViewerLogin().catch(() => undefined));
  if (!trustedActorLogin && token && token !== process.env.GITHUB_TOKEN) {
    console.warn(
      "[pr-truce] Could not determine the token's own login. If this is a GitHub App token, set the `bot-login` input (e.g. `my-app[bot]`) so PR Truce recognizes its own /defer receipts.",
    );
  }

  const ctx: RunContext = {
    client,
    owner,
    repo,
    configPath,
    modeOverride,
    maxRoundsOverride,
    dryRun,
    trustedActorLogin,
  };

  if (isSweep) {
    await sweepOpenPullRequests(ctx, eventName);
    return;
  }

  const result = await processPullRequest(ctx, prNumber!, {});
  if (!result) return;
  const { state, blockingCount } = result;

  // Set GitHub Action outputs
  setOutput("round", String(state.currentRound));
  setOutput("blocking-count", String(blockingCount));
  setOutput("needs-triage-count", String(state.unresolvedNeedsTriage.length));
  setOutput("non-blocking-count", String(state.unresolvedNonBlocking.length));
  setOutput("ai-suggestion-count", String(state.unresolvedAiSuggestions.length));
  setOutput("circuit-breaker-tripped", String(state.circuitBreaker.tripped));
  setOutput("gate-passed", String(state.gate.passed));
  setOutput("waiting-on", state.attention.waitingOn);
  setOutput("data-complete", String(state.completeness.complete));
}

interface RunContext {
  client: GitHubClient;
  owner: string;
  repo: string;
  configPath: string;
  modeOverride: string;
  maxRoundsOverride: string;
  dryRun: boolean;
  trustedActorLogin: string | undefined;
}

/**
 * Scheduled / manual refresh of every recently active open PR. Runs in the base repository with a
 * write token, so it also covers what event-triggered runs cannot post: fork PRs (read-only token)
 * and reviews whose runs GitHub holds for approval (Copilot). Unchanged summaries are not re-edited.
 */
async function sweepOpenPullRequests(ctx: RunContext, eventName: string): Promise<void> {
  const limit = Number.parseInt(getInput("sweep-limit", "30"), 10);
  const hours = Number.parseFloat(getInput("sweep-hours", "6"));
  if (!Number.isFinite(limit) || limit < 1) {
    throw new Error(`Invalid action input 'sweep-limit': expected an integer >= 1.`);
  }
  if (!Number.isFinite(hours) || hours <= 0) {
    throw new Error(`Invalid action input 'sweep-hours': expected a number > 0.`);
  }
  // A manual run refreshes every open PR (up to the limit); the schedule only recently active ones.
  const cutoffMs = eventName === "workflow_dispatch" ? 0 : Date.now() - hours * 60 * 60 * 1000;

  const open = await ctx.client.listOpenPullRequests(ctx.owner, ctx.repo, limit);
  const targets = open.filter((p) => Date.parse(p.updatedAt) >= cutoffMs);
  console.log(
    `[pr-truce] Sweep (${eventName}): ${targets.length} of ${open.length} open PR(s) to refresh.`,
  );

  let refreshed = 0;
  let failed = 0;
  for (const target of targets) {
    try {
      const result = await processPullRequest(ctx, target.number, { skipIfUnchanged: true });
      if (result) refreshed += 1;
    } catch (err) {
      failed += 1;
      console.warn(
        `[pr-truce] Sweep: PR #${target.number} failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
  setOutput("swept-count", String(refreshed));
  if (failed > 0 && refreshed === 0) {
    throw new Error(`Sweep failed for all ${failed} PR(s).`);
  }
}

async function processPullRequest(
  ctx: RunContext,
  prNumber: number,
  options: { skipIfUnchanged?: boolean },
): Promise<{ state: ReturnType<typeof evaluateConvergence>; blockingCount: number } | null> {
  const { client, owner, repo, configPath, modeOverride, maxRoundsOverride, dryRun, trustedActorLogin } = ctx;

  // Fetch PR snapshot first so config is read securely from the PR's base branch
  let pr = await client.fetchPullRequestSnapshot(owner, repo, prNumber);
  if (pr.state !== "OPEN") {
    console.log(`[pr-truce] Skipping PR #${pr.number} because state is ${pr.state}.`);
    return null;
  }

  const config = await loadTrustedConfig(
    client,
    owner,
    repo,
    pr.baseRef,
    configPath,
    maxRoundsOverride,
    modeOverride,
  );

  // Reconcile ALL unresolved threads with pending `/defer` requests on every run
  // (immune to missed events, edited comments, and prior transient failures)
  if (config.defer.enabled) {
    let needsSnapshotRefresh = false;

    for (const targetThread of pr.threads) {
      if (targetThread.isResolved) continue;
      const root = targetThread.comments[0];
      if (!root) continue;

      const inspection = inspectThreadDeferState(targetThread, pr.authorLogin, config, {
        trustedActorLogin,
      });
      if (inspection.kind === "none" || !inspection.deferComment) continue;

      const rootCommentId = Number.parseInt(root.id, 10);
      const requester = inspection.deferComment.authorLogin;
      const authorAssociation = inspection.deferComment.authorAssociation;

      if (inspection.kind === "already_deferred" && inspection.existingReceipt) {
        console.log(
          `[pr-truce] Thread ${targetThread.id} already deferred to #${inspection.existingReceipt.issueNumber}; skipping duplicate issue creation.`,
        );
        if (!dryRun && Number.isFinite(rootCommentId)) {
          await client
            .replyToReviewComment(
              owner,
              repo,
              prNumber,
              rootCommentId,
              `${DEFER_ERROR_MARKER}\nThis thread is already deferred to follow-up issue #${inspection.existingReceipt.issueNumber} (${inspection.existingReceipt.issueUrl}).`,
            )
            .catch((err) => console.warn(`[pr-truce] Could not reply to thread: ${String(err)}`));
        }
        continue;
      }

      const auth = isAuthorizedToDefer({
        requester,
        prAuthor: pr.authorLogin,
        threadAuthor: root.authorLogin,
        threadAuthorIsBot:
          isBotAccount(root.authorLogin, root.authorIsBot) ||
          isKnownBot(root.authorLogin, root.authorIsBot, config),
        authorAssociation,
        allowedAuthors: config.defer.allowed_authors,
      });

      if (!auth.allowed) {
        console.log(`[pr-truce] Unauthorized /defer by @${requester}: ${auth.reason}`);
        if (!dryRun && Number.isFinite(rootCommentId)) {
          await client
            .replyToReviewComment(
              owner,
              repo,
              prNumber,
              rootCommentId,
              `${DEFER_ERROR_MARKER}\nCould not defer this thread: ${auth.reason} The item remains active.`,
            )
            .catch((err) => console.warn(`[pr-truce] Could not reply to thread: ${String(err)}`));
        }
        continue;
      }

      if (dryRun) {
        console.log(`[pr-truce] [dry-run] Would defer thread ${targetThread.id} to issue.`);
        continue;
      }

      try {
        const issue = await client.createDeferIssue(
          owner,
          repo,
          prNumber,
          pr.url,
          targetThread,
          requester,
          inspection.customTitle,
          config.defer.issue_labels,
          { actorLogin: trustedActorLogin },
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

        if (Number.isFinite(rootCommentId)) {
          const receiptMarker = formatDeferReceiptMarker(issue.number, issue.url);
          const resolveNote = resolved
            ? "Thread resolved by PR Truce."
            : "Confirmed deferred by PR Truce; resolve this conversation whenever convenient.";
          await client
            .replyToReviewComment(
              owner,
              repo,
              prNumber,
              rootCommentId,
              `${receiptMarker}\nDeferred to follow-up issue #${issue.number} (${issue.url}). ${resolveNote}`,
            )
            .catch((err) => console.warn(`[pr-truce] Could not reply to thread: ${String(err)}`));
        }

        console.log(
          `[pr-truce] ${issue.existed ? "Reused existing defer issue for" : "Deferred"} thread ${targetThread.id} -> #${issue.number} (auto-resolved=${resolved})`,
        );
        needsSnapshotRefresh = true;
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        console.warn(`[pr-truce] /defer issue creation failed: ${errMsg}`);
        if (Number.isFinite(rootCommentId)) {
          const permHint =
            errMsg.includes("403") || errMsg.includes("404")
              ? " Ensure the workflow has `issues: write` permission (not available on fork PR tokens)."
              : "";
          await client
            .replyToReviewComment(
              owner,
              repo,
              prNumber,
              rootCommentId,
              `${DEFER_ERROR_MARKER}\nCould not create follow-up issue (${errMsg}).${permHint} This item remains active — reply \`/defer\` again to retry.`,
            )
            .catch((replyErr) =>
              console.warn(`[pr-truce] Could not post /defer failure reply: ${String(replyErr)}`),
            );
        }
      }
    }

    if (needsSnapshotRefresh) {
      // Refresh PR snapshot so dashboard reflects all verified defer receipts
      pr = await client.fetchPullRequestSnapshot(owner, repo, prNumber);
    }
  }

  // Evaluate convergence state machine
  const state = evaluateConvergence(pr, config, { trustedActorLogin });
  const dashboardMarkdown = renderDashboard(state, config);
  const blockingCount = state.unresolvedBlocking.length + state.bodyOnlyChangeRequests.length;

  console.log(
    `[pr-truce] PR #${pr.number} (mode=${config.mode}): Round ${state.currentRound}/${state.maxRounds} | Blocking: ${blockingCount} | Confirm: ${state.unresolvedNeedsTriage.length} | Nits: ${state.unresolvedNonBlocking.length} | Complete: ${state.completeness.complete} | Gate: ${state.gate.passed ? "PASS" : "FAIL"}`,
  );

  if (dryRun) {
    console.log("\n--- DRY RUN DASHBOARD ---\n" + dashboardMarkdown + "\n-------------------------\n");
  } else {
    // 1. Write Check Run FIRST in 'gate' mode so status gate updates even if fork PR permissions block comments/labels
    if (config.mode === "gate") {
      await client
        .upsertCheckRun(owner, repo, pr.headSha, state.gate)
        .catch((err) => {
          const hint = isPermissionDeniedError(err)
            ? "Grant 'checks: write' permission (note: fork PRs receive a read-only GITHUB_TOKEN)."
            : "Check Run update failed.";
          console.warn(`[pr-truce] Check Run skipped (${hint}): ${String(err)}`);
        });
    }

    // 2. Update single sticky dashboard comment (gracefully degrade on fork PR read-only token 403)
    await client
      .upsertStickyDashboard(owner, repo, prNumber, dashboardMarkdown, DASHBOARD_MARKER, {
        actorLogin: trustedActorLogin,
        skipIfUnchanged: options.skipIfUnchanged,
      })
      .catch((err) => {
        if (isPermissionDeniedError(err)) {
          console.warn(
            `[pr-truce] Sticky comment skipped (403 — fork PRs receive a read-only GITHUB_TOKEN; the scheduled run posts it): ${String(err)}`,
          );
          return;
        }
        throw err;
      });

    // 3. Sync circuit-breaker label only in 'gate' mode when enabled
    if (config.mode === "gate" && config.circuit_breaker.enabled) {
      await client
        .syncLabel(
          owner,
          repo,
          prNumber,
          config.circuit_breaker.label,
          state.circuitBreaker.tripped,
          pr.labels,
        )
        .catch((err) => {
          if (isPermissionDeniedError(err)) {
            console.warn(
              `[pr-truce] Label sync skipped (403 — read-only token on fork PR): ${String(err)}`,
            );
            return;
          }
          console.warn(`[pr-truce] Label sync failed: ${String(err)}`);
        });
    }
  }

  return { state, blockingCount };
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
  runAction().catch((err) => {
    console.error(`[pr-truce] Fatal error: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  });
}
