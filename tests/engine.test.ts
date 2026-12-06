import { describe, expect, it } from "vitest";
import {
  DASHBOARD_MARKER,
  DEFAULT_CONFIG,
  evaluateConvergence,
  formatDeferReceiptMarker,
  mergeConfig,
  renderDashboard,
} from "../src/core/index.js";
import type { PullRequestSnapshot } from "../src/core/types.js";

function basePr(overrides: Partial<PullRequestSnapshot> = {}): PullRequestSnapshot {
  return {
    owner: "acme",
    repo: "demo",
    number: 101,
    title: "feat: add rate limiter",
    url: "https://github.com/acme/demo/pull/101",
    authorLogin: "alice",
    state: "OPEN",
    isDraft: false,
    createdAt: "2026-11-20T09:00:00Z",
    headSha: "sha1",
    labels: [],
    requestedReviewers: ["bob"],
    commits: [
      { sha: "c1", committedAt: "2026-11-20T09:05:00Z", authorLogin: "alice" },
    ],
    reviews: [],
    threads: [],
    issueComments: [],
    ...overrides,
  };
}

describe("evaluateConvergence", () => {
  it("passes gate when 0 blocking items remain even if open nit threads exist", () => {
    const pr = basePr({
      reviews: [
        {
          id: "r1",
          authorLogin: "bob",
          authorIsBot: false,
          state: "APPROVED",
          submittedAt: "2026-11-20T10:00:00Z",
          body: "LGTM with a couple nits",
        },
      ],
      threads: [
        {
          id: "t1",
          path: "src/limit.ts",
          line: 10,
          isResolved: true,
          comments: [
            {
              id: "cm1",
              authorLogin: "bob",
              authorIsBot: false,
              body: "blocking: cap burst size",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "CHANGES_REQUESTED",
            },
          ],
        },
        {
          id: "t2",
          path: "src/limit.ts",
          line: 25,
          isResolved: false,
          comments: [
            {
              id: "cm2",
              authorLogin: "bob",
              authorIsBot: false,
              body: "nit: rename `lim` to `limiter`",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "APPROVED",
            },
          ],
        },
      ],
    });

    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(state.currentRound).toBe(1);
    expect(state.unresolvedBlocking).toHaveLength(0);
    expect(state.unresolvedNonBlocking).toHaveLength(1);
    expect(state.gate.passed).toBe(true);
    expect(state.attention.waitingOn).toBe("ready");
    expect(state.circuitBreaker.tripped).toBe(false);
  });

  it("counts rounds across push-then-review cycles and locks Round 1 blocking items", () => {
    const pr = basePr({
      commits: [
        { sha: "c1", committedAt: "2026-11-20T09:05:00Z" },
        { sha: "c2", committedAt: "2026-11-20T12:00:00Z" },
      ],
      reviews: [
        {
          id: "r1",
          authorLogin: "bob",
          authorIsBot: false,
          state: "CHANGES_REQUESTED",
          submittedAt: "2026-11-20T10:00:00Z",
          body: "",
        },
        {
          id: "r2",
          authorLogin: "bob",
          authorIsBot: false,
          state: "CHANGES_REQUESTED",
          submittedAt: "2026-11-20T14:00:00Z",
          body: "",
        },
      ],
      threads: [
        {
          id: "t1",
          path: "src/limit.ts",
          line: 12,
          isResolved: true,
          comments: [
            {
              id: "cm1",
              authorLogin: "bob",
              authorIsBot: false,
              body: "blocking: handle Redis timeout",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "CHANGES_REQUESTED",
            },
          ],
        },
        {
          id: "t2",
          path: "src/routes.ts",
          line: 44,
          isResolved: false,
          comments: [
            {
              id: "cm2",
              authorLogin: "bob",
              authorIsBot: false,
              body: "suggestion: maybe also refactor this unrelated route middleware?",
              createdAt: "2026-11-20T14:00:00Z",
              reviewState: "CHANGES_REQUESTED",
            },
          ],
        },
        {
          id: "t3",
          path: "src/limit.ts",
          line: 15,
          isResolved: false,
          comments: [
            {
              id: "cm3",
              authorLogin: "bob",
              authorIsBot: false,
              body: "bug: timeout unit is seconds instead of ms in the new commit",
              createdAt: "2026-11-20T14:00:00Z",
              reviewState: "CHANGES_REQUESTED",
            },
          ],
        },
      ],
    });

    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(state.currentRound).toBe(2);
    expect(state.lockedContractItems).toHaveLength(1);
    expect(state.unresolvedBlocking.map((t) => t.thread.id)).toEqual(["t3"]);
    expect(state.gate.passed).toBe(false);
    expect(state.attention.waitingOn).toBe("author");
  });

  it("trips circuit breaker past max_rounds when enabled and clears it via /sync-resolved", () => {
    const breakerConfig = mergeConfig({ circuit_breaker: { enabled: true } });
    const pr = basePr({
      commits: [
        { sha: "c1", committedAt: "2026-11-20T09:05:00Z" },
        { sha: "c2", committedAt: "2026-11-20T11:00:00Z" },
        { sha: "c3", committedAt: "2026-11-20T13:00:00Z" },
        { sha: "c4", committedAt: "2026-11-20T15:00:00Z" },
      ],
      reviews: [
        { id: "r1", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
        { id: "r2", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T12:00:00Z", body: "" },
        { id: "r3", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T14:00:00Z", body: "" },
        { id: "r4", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T16:00:00Z", body: "" },
      ],
      threads: [
        {
          id: "t1",
          path: "src/limit.ts",
          line: 8,
          isResolved: false,
          comments: [
            { id: "cm1", authorLogin: "bob", authorIsBot: false, body: "blocking: still disagree on API shape", createdAt: "2026-11-20T10:00:00Z", reviewState: "CHANGES_REQUESTED" },
          ],
        },
      ],
    });

    // Disabled by default
    expect(evaluateConvergence(pr, DEFAULT_CONFIG).circuitBreaker.tripped).toBe(false);

    const tripped = evaluateConvergence(pr, breakerConfig);
    expect(tripped.currentRound).toBe(4);
    expect(tripped.circuitBreaker.tripped).toBe(true);

    const dashboard = renderDashboard(tripped, breakerConfig);
    expect(dashboard).toContain(DASHBOARD_MARKER);
    expect(dashboard).toContain("Review circuit breaker tripped");
    expect(dashboard).toContain("/defer");

    // PR author CANNOT self-clear the circuit breaker via /sync-resolved
    const selfSyncedPr = {
      ...pr,
      issueComments: [
        {
          id: "ic0",
          authorLogin: "alice",
          authorIsBot: false,
          authorAssociation: "COLLABORATOR",
          body: "/sync-resolved Self-clearing",
          createdAt: "2026-11-20T16:15:00Z",
        },
      ],
    };
    expect(evaluateConvergence(selfSyncedPr, breakerConfig).circuitBreaker.tripped).toBe(true);

    // Posting /sync-resolved by reviewer or maintainer after Round 4 clears the circuit breaker
    const syncedPr = {
      ...pr,
      issueComments: [
        {
          id: "ic1",
          authorLogin: "bob",
          authorIsBot: false,
          authorAssociation: "MEMBER",
          body: "/sync-resolved Spoke on huddle, keeping current signature and shipping v1",
          createdAt: "2026-11-20T16:30:00Z",
        },
      ],
    };
    const cleared = evaluateConvergence(syncedPr, breakerConfig);
    expect(cleared.circuitBreaker.tripped).toBe(false);
    expect(cleared.circuitBreaker.clearedBySync).toBe(true);
    expect(cleared.circuitBreaker.syncNote).toContain("Spoke on huddle");
  });

  it("shifts attention back to reviewer when author pushes commits after latest review", () => {
    const pr = basePr({
      commits: [
        { sha: "c1", committedAt: "2026-11-20T09:05:00Z" },
        { sha: "c2", committedAt: "2026-11-20T11:30:00Z" },
      ],
      reviews: [
        { id: "r1", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
      ],
      threads: [
        {
          id: "t1",
          path: "src/limit.ts",
          line: 5,
          isResolved: true,
          comments: [
            { id: "cm1", authorLogin: "bob", authorIsBot: false, body: "blocking: add test", createdAt: "2026-11-20T10:00:00Z", reviewState: "CHANGES_REQUESTED" },
          ],
        },
      ],
    });

    const state = evaluateConvergence(pr, mergeConfig());
    expect(state.attention.waitingOn).toBe("reviewer");
    expect(state.attention.actors).toContain("bob");

    const withFooter = renderDashboard(state, mergeConfig({ dashboard: { show_footer: true } }));
    expect(withFooter).toContain("Generated by");

    const withoutFooter = renderDashboard(state, mergeConfig({ dashboard: { show_footer: false } }));
    expect(withoutFooter).not.toContain("Generated by");
  });

  it("records Round 2+ threads factually without calling them scope creep", () => {
    const pr = basePr({
      commits: [
        { sha: "c1", committedAt: "2026-11-20T09:05:00Z" },
        { sha: "c2", committedAt: "2026-11-20T12:00:00Z" },
      ],
      reviews: [
        { id: "r1", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
        { id: "r2", authorLogin: "bob", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T14:00:00Z", body: "" },
      ],
      threads: [
        {
          id: "t1",
          path: "src/limit.ts",
          line: 18,
          isResolved: false,
          comments: [
            {
              id: "cm1",
              authorLogin: "bob",
              authorIsBot: false,
              body: "**[P1] Keep verification independent of local cache**",
              createdAt: "2026-11-20T14:00:00Z",
              reviewState: "CHANGES_REQUESTED",
              url: "https://github.com/acme/demo/pull/101#discussion_r1",
            },
          ],
        },
        {
          id: "t2",
          path: "src/routes.ts",
          line: 42,
          isResolved: false,
          comments: [
            {
              id: "cm2",
              authorLogin: "bob",
              authorIsBot: false,
              body: "suggestion: maybe rename this route helper while here",
              createdAt: "2026-11-20T14:00:00Z",
              reviewState: "COMMENTED",
              url: "https://github.com/acme/demo/pull/101#discussion_r2",
            },
          ],
        },
      ],
    });

    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    const p1Thread = state.classifiedThreads.find((t) => t.thread.id === "t1")!;
    const suggestionThread = state.classifiedThreads.find((t) => t.thread.id === "t2")!;

    expect(p1Thread.severity).toBe("blocking");
    expect(p1Thread.isPostRoundOne).toBe(true);
    expect(state.unresolvedBlocking.map((t) => t.thread.id)).toEqual(["t1"]);

    expect(suggestionThread.severity).toBe("non_blocking");
    expect(suggestionThread.isPostRoundOne).toBe(true);
    expect(state.postRoundOneThreads.map((t) => t.thread.id)).toEqual(["t1", "t2"]);

    const dashboard = renderDashboard(state, DEFAULT_CONFIG);
    expect(dashboard).not.toContain("scope creep");
    expect(dashboard).toContain("#### Must fix (1)");
    expect(dashboard).toContain("Keep verification independent of local cache");
  });

  it("renders an unambiguous Round 0 summary for a solo PR with no reviews and never shows a TBD reviewer", () => {
    const pr = basePr({
      requestedReviewers: [],
      reviews: [],
      threads: [],
      fetchedAt: "2026-11-28T14:56:00Z",
    });

    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    const dashboard = renderDashboard(state, DEFAULT_CONFIG);

    expect(state.soloReview).toBe(true);
    expect(dashboard).toContain("### PR Truce · No reviews yet");
    expect(dashboard).toContain(
      "**Next:** Nothing blocking yet (`@alice`) — _No reviews yet; this summary updates when an AI reviewer posts_",
    );
    expect(dashboard).not.toContain("Ready to merge");
    expect(dashboard).not.toContain("TBD");
    expect(dashboard).not.toContain("Gate passing");
    expect(dashboard).not.toContain("Round 0/3");
    expect(dashboard).not.toContain("**Gate (");
    expect(dashboard).toContain("Last checked: 2026-11-28 14:56 UTC");
    expect(dashboard).toContain("Comment `/truce` to refresh");
  });

  it("says why the gate fails on a draft PR with incomplete data", () => {
    const pr = basePr({
      isDraft: true,
      completeness: { complete: false, truncatedSections: ["reviewThreads"] },
    });
    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(state.gate.passed).toBe(false);
    expect(state.statusHeadline).toBe("### PR Truce · Draft · Incomplete data");
    expect(state.gate.title).toContain("Incomplete PR data (reviewThreads) · Draft");
  });

  it("shows Needs confirmation on first screen, collapses deferred/resolved, and fails gate on truncated data", () => {
    const pr = basePr({
      fetchedAt: "2026-11-28T15:00:00Z",
      completeness: { complete: false, truncatedSections: ["reviewThreads"] },
      reviews: [
        { id: "r1", authorLogin: "bob", authorIsBot: false, state: "COMMENTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
      ],
      threads: [
        {
          id: "t-triage",
          path: "src/limit.ts",
          line: 12,
          isResolved: false,
          comments: [
            {
              id: "cm1",
              authorLogin: "bob",
              authorIsBot: false,
              body: "Does this handle negative retry counts?",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "COMMENTED",
              url: "https://github.com/acme/demo/pull/101#discussion_r10",
            },
          ],
        },
        {
          id: "t-defer",
          path: "src/routes.ts",
          line: 30,
          isResolved: false,
          comments: [
            {
              id: "cm2",
              authorLogin: "bob",
              authorIsBot: false,
              body: "blocking: add metrics histogram",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "CHANGES_REQUESTED",
              url: "https://github.com/acme/demo/pull/101#discussion_r11",
            },
            {
              id: "cm3",
              authorLogin: "github-actions[bot]",
              authorIsBot: true,
              body: `${formatDeferReceiptMarker(88, "https://github.com/acme/demo/issues/88")}\nDeferred`,
              createdAt: "2026-11-20T10:05:00Z",
            },
          ],
        },
        {
          id: "t-resolved",
          path: "src/limit.ts",
          line: 5,
          isResolved: true,
          comments: [
            {
              id: "cm4",
              authorLogin: "bob",
              authorIsBot: false,
              body: "blocking: fix typo in header",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "CHANGES_REQUESTED",
              url: "https://github.com/acme/demo/pull/101#discussion_r12",
            },
          ],
        },
      ],
    });

    const gateCfg = mergeConfig({ mode: "gate" });
    const state = evaluateConvergence(pr, gateCfg);
    expect(state.gate.passed).toBe(false);
    expect(state.unresolvedNeedsTriage).toHaveLength(1);
    expect(state.deferredThreads).toHaveLength(1);
    expect(state.resolvedThreads).toHaveLength(1);

    const dashboard = renderDashboard(state, gateCfg);
    expect(dashboard).toContain("### PR Truce · Incomplete data");
    expect(dashboard).toContain("**Gate (`PR Truce Gate`):** Incomplete PR data (reviewThreads)");
    expect(dashboard).toContain("#### Needs confirmation (1)");
    expect(dashboard).toContain("Deferred to follow-up issues (1)");
    expect(dashboard).toContain("[#88](https://github.com/acme/demo/issues/88)");
    expect(dashboard).toContain("<details><summary>Resolved (1)</summary>");
    expect(dashboard).toContain("Data: partial (reviewThreads)");
  });

  it("excludes bots from rounds, preserves rounds across rebase, keeps APPROVED across COMMENTED replies, and scopes ping-pong counts", () => {
    const breakerCfg = mergeConfig({ circuit_breaker: { enabled: true }, max_thread_replies: 4 });
    const pr = basePr({
      commits: [
        // Rewritten commit dates all appear AFTER reviews, simulating rebase + force-push
        { sha: "c1", committedAt: "2026-11-20T18:00:00Z" },
        { sha: "c2", committedAt: "2026-11-20T18:01:00Z" },
      ],
      reviews: [
        {
          id: "r1",
          authorLogin: "bob",
          authorIsBot: false,
          state: "APPROVED",
          submittedAt: "2026-11-20T10:00:00Z",
          commitOid: "orig-sha-1",
          body: "LGTM",
        },
        // Bot review + thread between pushes must NOT inflate human review round
        {
          id: "r-bot",
          authorLogin: "coderabbitai[bot]",
          authorIsBot: true,
          state: "COMMENTED",
          submittedAt: "2026-11-20T11:00:00Z",
          body: "AI summary",
        },
        // Human reply in thread creates a COMMENTED review AFTER APPROVED — must NOT erase approval
        {
          id: "r2",
          authorLogin: "bob",
          authorIsBot: false,
          state: "COMMENTED",
          submittedAt: "2026-11-20T12:00:00Z",
          commitOid: "orig-sha-2",
          body: "",
        },
      ],
      threads: [
        // Bot thread should not create a round
        {
          id: "t-bot",
          path: "src/limit.ts",
          line: 10,
          isResolved: false,
          comments: [
            {
              id: "cb1",
              authorLogin: "coderabbitai[bot]",
              authorIsBot: true,
              body: "nitpick: rename var",
              createdAt: "2026-11-20T11:00:00Z",
            },
          ],
        },
        // Deferred thread with 4 messages (root + reply + /defer + bot receipt) must NOT trip ping-pong breaker
        {
          id: "t-deferred",
          path: "src/limit.ts",
          line: 20,
          isResolved: false,
          comments: [
            { id: "cd1", authorLogin: "bob", authorIsBot: false, body: "blocking: split helper", createdAt: "2026-11-20T10:00:00Z" },
            { id: "cd2", authorLogin: "alice", authorIsBot: false, body: "Can we do later?", createdAt: "2026-11-20T10:10:00Z" },
            { id: "cd3", authorLogin: "bob", authorIsBot: false, body: "/defer", createdAt: "2026-11-20T10:20:00Z" },
            { id: "cd4", authorLogin: "github-actions[bot]", authorIsBot: true, body: formatDeferReceiptMarker(12, "https://github.com/acme/demo/issues/12"), createdAt: "2026-11-20T10:21:00Z" },
          ],
        },
        // Nit thread with 4 replies must NOT trip ping-pong breaker
        {
          id: "t-nit",
          path: "src/limit.ts",
          line: 30,
          isResolved: false,
          comments: [
            { id: "cn1", authorLogin: "bob", authorIsBot: false, body: "nit: style", createdAt: "2026-11-20T10:00:00Z" },
            { id: "cn2", authorLogin: "alice", authorIsBot: false, body: "r1", createdAt: "2026-11-20T10:01:00Z" },
            { id: "cn3", authorLogin: "bob", authorIsBot: false, body: "r2", createdAt: "2026-11-20T10:02:00Z" },
            { id: "cn4", authorLogin: "alice", authorIsBot: false, body: "r3", createdAt: "2026-11-20T10:03:00Z" },
          ],
        },
      ],
    });

    const state = evaluateConvergence(pr, breakerCfg);
    expect(state.currentRound).toBe(2); // preserved via distinct review.commitOid despite rebase
    expect(state.attention.waitingOn).toBe("ready"); // APPROVED not overwritten by COMMENTED
    expect(state.pingPongThreads).toHaveLength(0);
    expect(state.circuitBreaker.tripped).toBe(false);
  });

  it("supports gate.fail_on_needs_triage, waits for newly requested reviewers, and ignores fenced /sync-resolved", () => {
    const pr = basePr({
      requestedReviewers: ["bob", "carol"],
      commits: [
        { sha: "c1", committedAt: "2026-11-20T09:05:00Z" },
        { sha: "c2", committedAt: "2026-11-20T11:00:00Z" },
        { sha: "c3", committedAt: "2026-11-20T13:00:00Z" },
        { sha: "c4", committedAt: "2026-11-20T15:00:00Z" },
      ],
      reviews: [
        { id: "r1", authorLogin: "bob", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-20T10:00:00Z", body: "LGTM" },
        { id: "r2", authorLogin: "bob", authorIsBot: false, state: "COMMENTED", submittedAt: "2026-11-20T12:00:00Z", body: "" },
        { id: "r3", authorLogin: "bob", authorIsBot: false, state: "COMMENTED", submittedAt: "2026-11-20T14:00:00Z", body: "" },
        { id: "r4", authorLogin: "bob", authorIsBot: false, state: "COMMENTED", submittedAt: "2026-11-20T16:00:00Z", body: "" },
      ],
      threads: [
        {
          id: "t-triage",
          path: "src/limit.ts",
          line: 10,
          isResolved: false,
          comments: [
            {
              id: "cm1",
              authorLogin: "bob",
              authorIsBot: false,
              body: "Does this handle empty buckets?",
              createdAt: "2026-11-20T16:00:00Z",
              reviewState: "COMMENTED",
            },
          ],
        },
      ],
      issueComments: [
        {
          id: "ic-fenced",
          authorLogin: "bob",
          authorIsBot: false,
          authorAssociation: "MEMBER",
          body: "Example command:\n```\n/sync-resolved not real\n```",
          createdAt: "2026-11-20T16:30:00Z",
        },
      ],
    });

    const strictTriageCfg = mergeConfig({
      mode: "gate",
      gate: { fail_on_needs_triage: true },
      circuit_breaker: { enabled: true },
    });
    const triageState = evaluateConvergence(pr, strictTriageCfg);
    expect(triageState.gate.passed).toBe(false);
    expect(triageState.gate.title).toContain("awaiting confirmation");

    // Once triage is resolved, bob's approval is enough by default: carol (requested, never reviewed)
    // is optional. With required_approvals: 2 the PR waits on carol.
    const resolvedTriagePr = {
      ...pr,
      threads: [{ ...pr.threads[0]!, isResolved: true }],
    };
    const readyOnOne = evaluateConvergence(resolvedTriagePr, strictTriageCfg);
    expect(readyOnOne.attention.waitingOn).toBe("ready");
    expect(readyOnOne.attention.reason).toContain("also requested, optional: `@carol`");
    const waitingCarol = evaluateConvergence(
      resolvedTriagePr,
      mergeConfig({ gate: { fail_on_needs_triage: true }, required_approvals: 2 }),
    );
    expect(waitingCarol.attention.waitingOn).toBe("reviewer");
    expect(waitingCarol.attention.actors).toEqual(["carol"]);
    expect(waitingCarol.attention.reason).toBe("Waiting on reviewer sign-off (1/2 approvals)");

    // Fenced /sync-resolved must not clear a tripped circuit breaker
    const blockingPr = {
      ...pr,
      threads: [
        {
          id: "t-block",
          path: "src/limit.ts",
          line: 12,
          isResolved: false,
          comments: [
            {
              id: "cm2",
              authorLogin: "bob",
              authorIsBot: false,
              body: "blocking: handle overflow",
              createdAt: "2026-11-20T10:00:00Z",
              reviewState: "CHANGES_REQUESTED" as const,
            },
          ],
        },
      ],
    };
    const stillTripped = evaluateConvergence(blockingPr, strictTriageCfg);
    expect(stillTripped.circuitBreaker.tripped).toBe(true);
  });

  it("reports consistent status for bot-only blocking items, bot-only nits, body-only CHANGES_REQUESTED, and empty-body CHANGES_REQUESTED", () => {
    // 1. Bot-only blocking review (currentRound === 0): gate fails and header/summary do NOT say Waiting for initial review
    const botBlockingPr = basePr({
      reviews: [
        {
          id: "r-bot",
          authorLogin: "coderabbitai[bot]",
          authorIsBot: true,
          state: "COMMENTED",
          submittedAt: "2026-11-20T09:30:00Z",
          body: "",
        },
      ],
      threads: [
        {
          id: "t-bot-major",
          path: "src/limit.ts",
          line: 14,
          isResolved: false,
          comments: [
            {
              id: "cb1",
              authorLogin: "coderabbitai[bot]",
              authorIsBot: true,
              body: "**🟠 Major** · **Functional Correctness** · **Quick win**\n\nFix potential race condition.",
              createdAt: "2026-11-20T09:30:00Z",
            },
          ],
        },
      ],
    });

    const botBlockingState = evaluateConvergence(botBlockingPr, mergeConfig({ mode: "gate" }));
    expect(botBlockingState.currentRound).toBe(0);
    expect(botBlockingState.gate.passed).toBe(false);
    expect(botBlockingState.attention.waitingOn).toBe("author");
    expect(botBlockingState.statusHeadline).toBe("### PR Truce · 1 blocking left");
    expect(botBlockingState.gate.summary).not.toContain("No human or bot review");

    const botBlockingDash = renderDashboard(botBlockingState, mergeConfig({ mode: "gate" }));
    expect(botBlockingDash).toContain("### PR Truce · 1 blocking left");
    expect(botBlockingDash).not.toContain("Waiting for initial review");
    expect(botBlockingDash).toContain("#### Must fix (1)");

    // 2. Bot-only nit review (currentRound === 0): gate summary notes automated bot feedback only
    const botNitPr = basePr({
      reviews: [
        {
          id: "r-bot-nit",
          authorLogin: "coderabbitai[bot]",
          authorIsBot: true,
          state: "COMMENTED",
          submittedAt: "2026-11-20T09:30:00Z",
          body: "",
        },
      ],
      threads: [
        {
          id: "t-bot-minor",
          path: "src/limit.ts",
          line: 20,
          isResolved: false,
          comments: [
            {
              id: "cb2",
              authorLogin: "coderabbitai[bot]",
              authorIsBot: true,
              body: "**🟡 Minor** · **Style**\n\nConsider renaming variable.",
              createdAt: "2026-11-20T09:30:00Z",
            },
          ],
        },
      ],
    });
    const botNitState = evaluateConvergence(botNitPr, mergeConfig({ mode: "gate" }));
    expect(botNitState.gate.passed).toBe(true);
    expect(botNitState.gate.summary).toContain("automated bot feedback only");
    expect(botNitState.gate.summary).not.toContain("No human or bot review");

    // 3. Body-only CHANGES_REQUESTED review (0 inline threads, non-empty review body): fails gate and surfaces under Must fix
    const bodyOnlyPr = basePr({
      reviews: [
        {
          id: "r-body-only",
          authorLogin: "bob",
          authorIsBot: false,
          state: "CHANGES_REQUESTED",
          submittedAt: "2026-11-20T10:00:00Z",
          body: "Please add integration tests for rate-limit burst recovery.",
        },
      ],
      threads: [],
    });

    const bodyOnlyState = evaluateConvergence(bodyOnlyPr, mergeConfig({ mode: "gate" }));
    expect(bodyOnlyState.bodyOnlyChangeRequests).toHaveLength(1);
    expect(bodyOnlyState.gate.passed).toBe(false);
    expect(bodyOnlyState.attention.waitingOn).toBe("author");
    expect(bodyOnlyState.statusHeadline).toContain("1 blocking left");

    const bodyOnlyDash = renderDashboard(bodyOnlyState, mergeConfig({ mode: "gate" }));
    expect(bodyOnlyDash).toContain("### PR Truce · Round 1/3 · 1 blocking left");
    expect(bodyOnlyDash).toContain("**Next:** Waiting on author");
    expect(bodyOnlyDash).toContain("#### Must fix (1)");
    expect(bodyOnlyDash).toContain("Please add integration tests for rate-limit burst recovery.");
    expect(bodyOnlyDash).not.toContain("Ready to converge");

    // 4. Empty-body CHANGES_REQUESTED with 0 unresolved threads: header & gate reflect active change request consistently
    const emptyBodyChangesPr = basePr({
      reviews: [
        {
          id: "r-empty-cr",
          authorLogin: "bob",
          authorIsBot: false,
          state: "CHANGES_REQUESTED",
          submittedAt: "2026-11-20T10:00:00Z",
          body: "",
        },
      ],
      threads: [],
    });

    const emptyCrState = evaluateConvergence(emptyBodyChangesPr, mergeConfig({ mode: "gate" }));
    expect(emptyCrState.bodyOnlyChangeRequests).toHaveLength(0);
    expect(emptyCrState.gate.passed).toBe(true);
    expect(emptyCrState.attention.waitingOn).toBe("author");
    expect(emptyCrState.statusHeadline).toContain("Changes requested");
    expect(emptyCrState.gate.title).toContain("0 blocking threads left (changes requested)");
    expect(emptyCrState.gate.title).not.toContain("Ready to converge");
  });

  it("keeps a CHANGES_REQUESTED review body as must-fix unless the same review opened a blocking thread", () => {
    const crReview = {
      id: "PRR_cr",
      authorLogin: "bob",
      authorIsBot: false,
      state: "CHANGES_REQUESTED" as const,
      submittedAt: "2026-11-20T10:05:00Z",
      body: "Please split the module; this design will not work.",
    };
    const inlineThread = (body: string, isResolved: boolean, createdAt = "2026-11-20T10:05:00Z") => ({
      id: "t-inline",
      path: "src/limit.ts",
      line: 3,
      isResolved,
      comments: [
        {
          id: "c-inline",
          authorLogin: "bob",
          authorIsBot: false,
          body,
          createdAt,
          reviewState: "CHANGES_REQUESTED" as const,
          reviewId: "PRR_cr",
        },
      ],
    });
    const cfg = mergeConfig({ mode: "gate" });

    // 1. Body + only a nit inline thread: the body still blocks (previously the nit thread hid it and the gate passed).
    const nitOnly = evaluateConvergence(basePr({ reviews: [crReview], threads: [inlineThread("nit: rename x", false)] }), cfg);
    expect(nitOnly.bodyOnlyChangeRequests).toHaveLength(1);
    expect(nitOnly.gate.passed).toBe(false);
    expect(nitOnly.statusHeadline).toContain("1 blocking left");
    expect(renderDashboard(nitOnly, cfg)).toContain("Please split the module");

    // 2. Body + blocking thread drafted 5 minutes before submit: counted once, not twice.
    const drafted = evaluateConvergence(
      basePr({
        reviews: [{ ...crReview, body: "See inline comments." }],
        threads: [inlineThread("blocking: race in refill()", false, "2026-11-20T10:00:00Z")],
      }),
      cfg,
    );
    expect(drafted.bodyOnlyChangeRequests).toHaveLength(0);
    expect(drafted.unresolvedBlocking).toHaveLength(1);
    expect(drafted.statusHeadline).toContain("1 blocking left");

    // 3. Same review once its blocking thread is resolved: no extra must-fix item from the body.
    const resolved = evaluateConvergence(
      basePr({
        reviews: [{ ...crReview, body: "See inline comments." }],
        threads: [inlineThread("blocking: race in refill()", true, "2026-11-20T10:00:00Z")],
      }),
      cfg,
    );
    expect(resolved.bodyOnlyChangeRequests).toHaveLength(0);

    // 4. A blocking thread from an earlier review does not cover a newer change request's body.
    const olderThread = inlineThread("blocking: old item", false);
    olderThread.comments[0]!.reviewId = "PRR_older";
    const unrelated = evaluateConvergence(basePr({ reviews: [crReview], threads: [olderThread] }), cfg);
    expect(unrelated.bodyOnlyChangeRequests).toHaveLength(1);
    expect(unrelated.statusHeadline).toContain("2 blocking left");
  });

  it("collapses unrated AI comments into their own non-blocking section, with a needs_triage opt-out", () => {
    const pr = basePr({
      reviews: [
        {
          id: "r-copilot",
          authorLogin: "copilot-pull-request-reviewer[bot]",
          authorIsBot: true,
          state: "COMMENTED",
          submittedAt: "2026-11-20T09:30:00Z",
          body: "",
        },
        {
          id: "r-bob",
          authorLogin: "bob",
          authorIsBot: false,
          state: "APPROVED",
          submittedAt: "2026-11-20T10:00:00Z",
          body: "",
        },
      ],
      threads: [
        {
          id: "t-copilot",
          path: "src/limit.ts",
          line: 9,
          isResolved: false,
          comments: [
            {
              id: "cp1",
              authorLogin: "copilot-pull-request-reviewer[bot]",
              authorIsBot: true,
              body: "Consider extracting this retry loop into a helper for readability.",
              createdAt: "2026-11-20T09:30:00Z",
            },
          ],
        },
      ],
    });

    // Default (collapse): not "to confirm", gate passes even with fail_on_needs_triage.
    const cfg = mergeConfig({ mode: "gate", gate: { fail_on_needs_triage: true } });
    const state = evaluateConvergence(pr, cfg);
    expect(state.unresolvedAiSuggestions).toHaveLength(1);
    expect(state.unresolvedNeedsTriage).toHaveLength(0);
    expect(state.unresolvedNonBlocking).toHaveLength(0);
    expect(state.gate.passed).toBe(true);
    expect(state.gate.title).toContain("1 AI suggestion folded");
    const dash = renderDashboard(state, cfg);
    expect(dash).toContain("<details><summary>AI suggestions — medium / unrated (1)</summary>");
    expect(dash).toContain("`copilot-pull-request-reviewer` _(unrated)_ Consider extracting this retry loop");
    expect(dash).not.toContain("Needs confirmation");

    // Opt-out: unrated: needs_triage puts it back under Needs confirmation (and fails the gate here).
    const triageCfg = mergeConfig({
      mode: "gate",
      gate: { fail_on_needs_triage: true },
      ai_bot_policy: { unrated: "needs_triage" },
    });
    const triageState = evaluateConvergence(pr, triageCfg);
    expect(triageState.unresolvedAiSuggestions).toHaveLength(0);
    expect(triageState.unresolvedNeedsTriage).toHaveLength(1);
    expect(triageState.gate.passed).toBe(false);
    expect(renderDashboard(triageState, triageCfg)).toContain("#### Needs confirmation (1)");
  });

  it("treats AI reviews as the review rounds in a solo PR and never waits on a reviewer", () => {
    const aiReview = (id: string, at: string, commitOid: string) => ({
      id,
      authorLogin: "coderabbitai[bot]",
      authorIsBot: true,
      state: "COMMENTED" as const,
      submittedAt: at,
      body: "",
      commitOid,
    });
    const aiThread = (id: string, at: string, body: string, isResolved = false) => ({
      id,
      path: "src/limit.ts",
      line: 7,
      isResolved,
      comments: [{ id: `c-${id}`, authorLogin: "coderabbitai[bot]", authorIsBot: true, body, createdAt: at }],
    });
    const major = "**🟠 Major** · **Functional Correctness**\n\nRace in refill().";
    const minor = "**🟡 Minor** · **Style**\n\nRename x.";

    // Round 1: CodeRabbit flags a Major -> waiting on the author, not on a reviewer.
    const r1 = evaluateConvergence(
      basePr({
        requestedReviewers: [],
        reviews: [aiReview("r1", "2026-11-20T09:10:00Z", "c1")],
        threads: [aiThread("t1", "2026-11-20T09:10:00Z", major), aiThread("t2", "2026-11-20T09:10:00Z", minor)],
      }),
      DEFAULT_CONFIG,
    );
    expect(r1.soloReview).toBe(true);
    expect(r1.currentRound).toBe(1);
    expect(r1.statusHeadline).toBe("### PR Truce · Round 1/3 · 1 blocking left");
    expect(r1.attention).toMatchObject({ waitingOn: "author", actors: ["alice"] });
    const dash1 = renderDashboard(r1, DEFAULT_CONFIG);
    expect(dash1).toContain("**Next:** Waiting on author (`@alice`) — _1 must-fix item(s) from AI review_");
    expect(dash1).not.toContain("TBD");
    expect(dash1).not.toContain("Waiting for initial review");

    // Round 2: author pushed a fix, resolved the Major, CodeRabbit re-reviewed -> ready to merge.
    const r2 = evaluateConvergence(
      basePr({
        requestedReviewers: [],
        commits: [
          { sha: "c1", committedAt: "2026-11-20T09:05:00Z", authorLogin: "alice" },
          { sha: "c2", committedAt: "2026-11-20T11:00:00Z", authorLogin: "alice" },
        ],
        reviews: [aiReview("r1", "2026-11-20T09:10:00Z", "c1"), aiReview("r2", "2026-11-20T11:05:00Z", "c2")],
        threads: [
          aiThread("t1", "2026-11-20T09:10:00Z", major, true),
          aiThread("t2", "2026-11-20T09:10:00Z", minor),
        ],
      }),
      DEFAULT_CONFIG,
    );
    expect(r2.currentRound).toBe(2);
    expect(r2.attention.waitingOn).toBe("ready");
    expect(r2.gate.passed).toBe(true);
    expect(r2.statusHeadline).toBe("### PR Truce · Round 2/3 · Ready to merge");
    expect(renderDashboard(r2, DEFAULT_CONFIG)).not.toContain("TBD");

    // A requested human reviewer turns solo mode off: bot reviews no longer count as rounds.
    const team = evaluateConvergence(
      basePr({ requestedReviewers: ["bob"], reviews: [aiReview("r1", "2026-11-20T09:10:00Z", "c1")], threads: [] }),
      DEFAULT_CONFIG,
    );
    expect(team.soloReview).toBe(false);
    expect(team.currentRound).toBe(0);
  });

  it("does not count a bot's 'unable to review' notice as a review round", () => {
    const failed = evaluateConvergence(
      basePr({
        requestedReviewers: [],
        reviews: [
          {
            id: "r-copilot",
            authorLogin: "copilot-pull-request-reviewer",
            authorIsBot: true,
            state: "COMMENTED",
            submittedAt: "2026-11-20T09:10:00Z",
            body: "Copilot was unable to review this pull request because the user who requested the review has insufficient remaining quota.",
            commitOid: "c1",
          },
        ],
        threads: [],
      }),
      DEFAULT_CONFIG,
    );
    expect(failed.soloReview).toBe(true);
    expect(failed.currentRound).toBe(0);
    expect(failed.statusHeadline).toBe("### PR Truce · No reviews yet");
    expect(renderDashboard(failed, DEFAULT_CONFIG)).not.toContain("Ready to merge");
  });

  it("keeps solo mode when Copilot is the requested reviewer and tells the author to refresh after it reviews", () => {
    const pending = evaluateConvergence(
      basePr({ requestedReviewers: ["Copilot"], reviews: [], threads: [] }),
      DEFAULT_CONFIG,
    );
    expect(pending.soloReview).toBe(true);
    expect(pending.copilotReviewPending).toBe(true);
    expect(pending.attention.actors).not.toContain("Copilot");
    const dash = renderDashboard(pending, DEFAULT_CONFIG);
    expect(dash).toContain("Copilot review requested");
    expect(dash).toContain("comment `/truce`");

    const noCopilot = evaluateConvergence(basePr({ requestedReviewers: [], reviews: [], threads: [] }), DEFAULT_CONFIG);
    expect(noCopilot.copilotReviewPending).toBe(false);
    expect(renderDashboard(noCopilot, DEFAULT_CONFIG)).not.toContain("Copilot review requested");
  });
});

describe("team review habits", () => {
  const thread = (id: string, login: string, createdAt: string, extra: Array<{ login: string; at: string }> = []) => ({
    id,
    path: "src/a.ts",
    line: 3,
    isResolved: false,
    comments: [
      { id: `${id}-0`, authorLogin: login, authorIsBot: false, body: `Point ${id}: fix the retry bound`, createdAt, reviewState: "CHANGES_REQUESTED" as const },
      ...extra.map((e, i) => ({ id: `${id}-${i + 1}`, authorLogin: e.login, authorIsBot: false, body: "Done in the next commit.", createdAt: e.at })),
    ],
  });

  it("treats a reviewer's own open threads as settled once that reviewer approves (no Resolve click)", () => {
    const pr = basePr({
      requestedReviewers: [],
      reviews: [
        { id: "r1", authorLogin: "eric", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
        { id: "r2", authorLogin: "eric", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-20T12:00:00Z", body: "" },
      ],
      threads: [
        thread("t1", "eric", "2026-11-20T10:00:00Z", [{ login: "alice", at: "2026-11-20T11:00:00Z" }]),
        thread("t2", "eric", "2026-11-20T10:00:00Z"),
      ],
    });
    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(state.unresolvedBlocking).toHaveLength(0);
    expect(state.gate.passed).toBe(true);
    expect(state.attention.waitingOn).toBe("ready");
    expect(state.resolvedThreads.map((t) => t.resolvedByApproval)).toEqual(["eric", "eric"]);
    expect(renderDashboard(state, DEFAULT_CONFIG)).toContain("settled by `@eric`'s approval");
  });

  it("keeps a thread open when the reviewer commented after approving, or when someone else approved", () => {
    const pr = basePr({
      requestedReviewers: [],
      reviews: [
        { id: "r1", authorLogin: "eric", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
        { id: "r2", authorLogin: "yi", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:05:00Z", body: "" },
        { id: "r3", authorLogin: "eric", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-20T12:00:00Z", body: "" },
      ],
      threads: [
        thread("t1", "eric", "2026-11-20T10:00:00Z", [{ login: "eric", at: "2026-11-20T13:00:00Z" }]),
        thread("t2", "yi", "2026-11-20T10:05:00Z"),
        // "Approve, but fix this first": a blocking comment submitted with the approval itself
        {
          ...thread("t3", "eric", "2026-11-20T11:59:00Z"),
          comments: [{ id: "t3-0", authorLogin: "eric", authorIsBot: false, body: "blocking: keep the bound", createdAt: "2026-11-20T11:59:00Z", reviewId: "r3" }],
        },
      ],
    });
    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(state.unresolvedBlocking.map((t) => t.thread.id)).toEqual(["t1", "t2", "t3"]);
    expect(state.gate.passed).toBe(false);
  });

  it("hands re-review to whoever requested the changes, not an idle requested reviewer", () => {
    const pr = basePr({
      requestedReviewers: ["lucas"],
      reviews: [
        { id: "r1", authorLogin: "eric", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T10:00:00Z", body: "" },
      ],
      threads: [thread("t1", "eric", "2026-11-20T10:00:00Z")],
    });
    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(state.attention.waitingOn).toBe("author");
    expect(state.attention.nextActors).toEqual(["eric"]);
  });
});
