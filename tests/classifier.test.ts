import { describe, expect, it } from "vitest";
import { classifyThread, DEFAULT_CONFIG, mergeConfig } from "../src/core/index.js";
import type { ReviewThread } from "../src/core/types.js";

function makeThread(
  body: string,
  opts: {
    author?: string;
    isBot?: boolean;
    reviewState?: "APPROVED" | "CHANGES_REQUESTED" | "COMMENTED";
    replies?: Array<{ author: string; body: string }>;
  } = {},
): ReviewThread {
  return {
    id: "thread-1",
    path: "src/app.ts",
    line: 42,
    isResolved: false,
    comments: [
      {
        id: "c1",
        authorLogin: opts.author ?? "bob",
        authorIsBot: opts.isBot ?? false,
        body,
        createdAt: "2026-11-20T10:00:00Z",
        reviewState: opts.reviewState,
      },
      ...(opts.replies ?? []).map((r, i) => ({
        id: `c${i + 2}`,
        authorLogin: r.author,
        authorIsBot: false,
        body: r.body,
        createdAt: `2026-11-20T1${i + 1}:00:00Z`,
      })),
    ],
  };
}

describe("classifyThread", () => {
  it("parses conventional comment labels and decorations accurately", () => {
    const issueNonBlocking = classifyThread(
      makeThread("issue (non-blocking): We can optimize this query in a follow-up."),
      1,
      DEFAULT_CONFIG,
    );
    expect(issueNonBlocking.severity).toBe("non_blocking");

    const suggestionBlocking = classifyThread(
      makeThread("suggestion (blocking): Must sanitize SQL parameter here."),
      1,
      DEFAULT_CONFIG,
    );
    expect(suggestionBlocking.severity).toBe("blocking");

    const nit = classifyThread(makeThread("nit: rename `foo` to `userId`"), 1, DEFAULT_CONFIG);
    expect(nit.severity).toBe("non_blocking");
    expect(nit.label).toBe("nit");

    const bug = classifyThread(makeThread("bug: off-by-one when array is empty"), 1, DEFAULT_CONFIG);
    expect(bug.severity).toBe("blocking");
    expect(bug.label).toBe("bug");
  });

  it("parses bracket-style tags like [nit], [blocking], [P1], [P2] and numbered em-dash headers", () => {
    expect(classifyThread(makeThread("[nit] prefer const here"), 1, DEFAULT_CONFIG).severity).toBe(
      "non_blocking",
    );
    expect(
      classifyThread(makeThread("[blocking] missing auth check"), 1, DEFAULT_CONFIG).severity,
    ).toBe("blocking");
    expect(
      classifyThread(makeThread("[P1] Publish actual files to project space"), 1, DEFAULT_CONFIG)
        .severity,
    ).toBe("blocking");
    expect(
      classifyThread(makeThread("[P2] Put four-corpus batch in first-run guide"), 1, DEFAULT_CONFIG)
        .severity,
    ).toBe("non_blocking");
    expect(
      classifyThread(makeThread("11. Nit — src/substrate/extension.py:386"), 1, DEFAULT_CONFIG)
        .severity,
    ).toBe("non_blocking");
    expect(
      classifyThread(makeThread("2. Important — docs/scan.py:201"), 1, DEFAULT_CONFIG).severity,
    ).toBe("blocking");
  });

  it("honors slash command overrides (/non-blocking, /blocking, /defer)", () => {
    const downgraded = classifyThread(
      makeThread("issue: refactor helper", {
        replies: [{ author: "bob", body: "Actually fine for later /non-blocking" }],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(downgraded.severity).toBe("non_blocking");

    const upgraded = classifyThread(
      makeThread("nit: maybe check timeout", {
        replies: [{ author: "bob", body: "On second thought this causes hangs /blocking" }],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(upgraded.severity).toBe("blocking");

    const deferred = classifyThread(
      makeThread("issue: extract retry policy", {
        replies: [{ author: "alex", body: "/defer Extract retry policy helper" }],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(deferred.severity).toBe("non_blocking");
    expect(deferred.isDeferred).toBe(true);
  });

  it("applies AI bot policy to downgrade nits and cap rounds while keeping real bugs", () => {
    const aiNit = classifyThread(
      makeThread("_🧹 Nitpick_: Consider renaming variable", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(aiNit.isBotOrigin).toBe(true);
    expect(aiNit.severity).toBe("non_blocking");

    const aiCritical = classifyThread(
      makeThread("_⚠️ Potential issue_: Unhandled null pointer causes crash", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(aiCritical.severity).toBe("blocking");

    const aiPastCap = classifyThread(
      makeThread("Consider extracting this helper function for cleaner code.", {
        author: "cursor[bot]",
        isBot: true,
      }),
      3,
      DEFAULT_CONFIG,
    );
    expect(aiPastCap.severity).toBe("non_blocking");
    expect(aiPastCap.suppressedByAiCap).toBe(true);
  });

  it("falls back to review_state for unlabeled human comments", () => {
    const fromChangesRequested = classifyThread(
      makeThread("Please check what happens when payload is empty.", {
        reviewState: "CHANGES_REQUESTED",
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(fromChangesRequested.severity).toBe("blocking");

    const fromCommented = classifyThread(
      makeThread("Curious why we chose Map over Record here?", {
        reviewState: "COMMENTED",
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(fromCommented.severity).toBe("non_blocking");

    const strictConfig = mergeConfig({ classification: { unlabeled_mode: "blocking" } });
    expect(
      classifyThread(
        makeThread("Curious why we chose Map over Record here?", { reviewState: "COMMENTED" }),
        1,
        strictConfig,
      ).severity,
    ).toBe("blocking");
  });
});
