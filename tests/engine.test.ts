import { describe, expect, it } from "vitest";
import {
  DASHBOARD_MARKER,
  DEFAULT_CONFIG,
  evaluateConvergence,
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
      { sha: "c1", committedAt: "2026-11-20T09:05:00Z", authorLogin: "alice", changedFiles: ["src/limit.ts", "src/routes.ts"] },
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

  it("counts rounds across push-then-review cycles and detects Round 2+ scope creep on untouched files", () => {
    const pr = basePr({
      commits: [
        { sha: "c1", committedAt: "2026-11-20T09:05:00Z", changedFiles: ["src/limit.ts", "src/routes.ts"] },
        { sha: "c2", committedAt: "2026-11-20T12:00:00Z", changedFiles: ["src/limit.ts"] },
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
          path: "src/routes.ts", // Untouched in c2 -> scope creep!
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
          path: "src/limit.ts", // Touched in c2 -> NOT scope creep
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
    expect(state.scopeCreepThreads.map((t) => t.thread.id)).toEqual(["t2"]);
    expect(state.unresolvedBlocking.map((t) => t.thread.id)).toEqual(["t3"]);
    expect(state.gate.passed).toBe(false);
    expect(state.attention.waitingOn).toBe("author");
  });

  it("trips circuit breaker past max_rounds and clears it via /sync-resolved", () => {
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

    const tripped = evaluateConvergence(pr, DEFAULT_CONFIG);
    expect(tripped.currentRound).toBe(4);
    expect(tripped.circuitBreaker.tripped).toBe(true);

    const dashboard = renderDashboard(tripped, DEFAULT_CONFIG);
    expect(dashboard).toContain(DASHBOARD_MARKER);
    expect(dashboard).toContain("Circuit breaker tripped");
    expect(dashboard).toContain("/defer");

    // Posting /sync-resolved after Round 4 clears the circuit breaker
    const syncedPr = {
      ...pr,
      issueComments: [
        {
          id: "ic1",
          authorLogin: "alice",
          authorIsBot: false,
          body: "/sync-resolved Spoke on huddle, keeping current signature and shipping v1",
          createdAt: "2026-11-20T16:30:00Z",
        },
      ],
    };
    const cleared = evaluateConvergence(syncedPr, DEFAULT_CONFIG);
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

  it("does not misflag Round 2 [P1] blocking findings as scope creep when commit changedFiles are absent", () => {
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
            },
          ],
        },
      ],
    });

    const state = evaluateConvergence(pr, DEFAULT_CONFIG);
    const p1Thread = state.classifiedThreads.find((t) => t.thread.id === "t1")!;
    const suggestionThread = state.classifiedThreads.find((t) => t.thread.id === "t2")!;

    expect(p1Thread.severity).toBe("blocking");
    expect(p1Thread.isScopeCreep).toBe(false);
    expect(state.unresolvedBlocking.map((t) => t.thread.id)).toEqual(["t1"]);

    expect(suggestionThread.severity).toBe("non_blocking");
    expect(suggestionThread.isScopeCreep).toBe(true);
    expect(state.scopeCreepThreads.map((t) => t.thread.id)).toEqual(["t2"]);
  });
});
