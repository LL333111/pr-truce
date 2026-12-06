import { describe, expect, it } from "vitest";
import {
  classifyThread,
  DEFER_ERROR_MARKER,
  DEFAULT_CONFIG,
  extractSummary,
  formatDeferReceiptMarker,
  isAuthorizedToDefer,
  mergeConfig,
} from "../src/core/index.js";
import type { ReviewThread } from "../src/core/types.js";

function makeThread(
  body: string,
  opts: {
    author?: string;
    isBot?: boolean;
    reviewState?: "APPROVED" | "CHANGES_REQUESTED" | "COMMENTED";
    replies?: Array<{ author: string; body: string; isBot?: boolean }>;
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
        authorIsBot: r.isBot ?? false,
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

  it("honors slash overrides and requires a verified bot receipt for /defer", () => {
    const downgraded = classifyThread(
      makeThread("issue: refactor helper", {
        replies: [{ author: "bob", body: "Actually fine for later\n/non-blocking" }],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(downgraded.severity).toBe("non_blocking");

    const upgraded = classifyThread(
      makeThread("nit: maybe check timeout", {
        replies: [{ author: "bob", body: "On second thought this causes hangs\n/blocking" }],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(upgraded.severity).toBe("blocking");

    // Raw /defer text alone must NOT clear a blocking thread
    const unverifiedDefer = classifyThread(
      makeThread("issue: extract retry policy", {
        replies: [{ author: "alex", body: "/defer Extract retry policy helper" }],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(unverifiedDefer.severity).toBe("blocking");
    expect(unverifiedDefer.isDeferred).toBe(false);
    expect(unverifiedDefer.deferPending).toBe(true);

    // Verified bot receipt DOES mark the thread deferred with issue metadata
    const verifiedDefer = classifyThread(
      makeThread("issue: extract retry policy", {
        replies: [
          { author: "bob", body: "/defer Extract retry policy helper" },
          {
            author: "github-actions[bot]",
            isBot: true,
            body: `${formatDeferReceiptMarker(42, "https://github.com/acme/demo/issues/42")}\nDeferred to follow-up issue #42.`,
          },
        ],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(verifiedDefer.severity).toBe("non_blocking");
    expect(verifiedDefer.isDeferred).toBe(true);
    expect(verifiedDefer.deferredIssueNumber).toBe(42);
    expect(verifiedDefer.deferredIssueUrl).toBe("https://github.com/acme/demo/issues/42");
    expect(verifiedDefer.deferPending).toBe(false);

    // Subsequent /blocking overrides an earlier defer receipt
    const reblocked = classifyThread(
      makeThread("issue: extract retry policy", {
        replies: [
          { author: "bob", body: "/defer" },
          {
            author: "github-actions[bot]",
            isBot: true,
            body: formatDeferReceiptMarker(42, "https://github.com/acme/demo/issues/42"),
          },
          { author: "bob", body: "Actually needed in this PR\n/blocking" },
        ],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(reblocked.severity).toBe("blocking");
    expect(reblocked.isDeferred).toBe(false);

    // Bot error reply mentioning /defer must not mark deferPending or change severity
    const botErrorReply = classifyThread(
      makeThread("nit: minor naming", {
        replies: [
          {
            author: "github-actions[bot]",
            isBot: true,
            body: `${DEFER_ERROR_MARKER}\nCould not defer — reply \`/defer\` again or \`/blocking\` later.`,
          },
        ],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(botErrorReply.severity).toBe("non_blocking");
    expect(botErrorReply.deferPending).toBeUndefined();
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

  it("places unlabeled COMMENTED human comments into needs_triage by default and honors configured fallbacks", () => {
    const fromChangesRequested = classifyThread(
      makeThread("Please check what happens when payload is empty.", {
        reviewState: "CHANGES_REQUESTED",
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(fromChangesRequested.severity).toBe("blocking");

    const fromCommentedDefault = classifyThread(
      makeThread("This looks like it leaks memory on retry.", {
        reviewState: "COMMENTED",
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(fromCommentedDefault.severity).toBe("needs_triage");

    const fromApproved = classifyThread(
      makeThread("Tiny thought on naming.", {
        reviewState: "APPROVED",
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(fromApproved.severity).toBe("non_blocking");

    const reviewStateCfg = mergeConfig({ classification: { unlabeled_mode: "review_state" } });
    expect(
      classifyThread(
        makeThread("Curious why we chose Map over Record here?", { reviewState: "COMMENTED" }),
        1,
        reviewStateCfg,
      ).severity,
    ).toBe("non_blocking");

    const strictConfig = mergeConfig({ classification: { unlabeled_mode: "blocking" } });
    expect(
      classifyThread(
        makeThread("Curious why we chose Map over Record here?", { reviewState: "COMMENTED" }),
        1,
        strictConfig,
      ).severity,
    ).toBe("blocking");
  });

  it("enforces /defer authorization rules cleanly", () => {
    // PR author cannot self-defer a human review thread
    expect(
      isAuthorizedToDefer({
        requester: "alice",
        prAuthor: "alice",
        threadAuthor: "bob",
        threadAuthorIsBot: false,
        authorAssociation: "COLLABORATOR",
        allowedAuthors: "reviewer_or_maintainer",
      }).allowed,
    ).toBe(false);

    // Original thread reviewer can defer their own thread
    expect(
      isAuthorizedToDefer({
        requester: "bob",
        prAuthor: "alice",
        threadAuthor: "bob",
        threadAuthorIsBot: false,
        authorAssociation: "CONTRIBUTOR",
        allowedAuthors: "reviewer_or_maintainer",
      }).allowed,
    ).toBe(true);

    // Maintainer can defer a human reviewer's thread
    expect(
      isAuthorizedToDefer({
        requester: "carol",
        prAuthor: "alice",
        threadAuthor: "bob",
        threadAuthorIsBot: false,
        authorAssociation: "MEMBER",
        allowedAuthors: "reviewer_or_maintainer",
      }).allowed,
    ).toBe(true);

    // PR author CAN defer a bot comment under reviewer_or_maintainer
    expect(
      isAuthorizedToDefer({
        requester: "alice",
        prAuthor: "alice",
        threadAuthor: "coderabbitai[bot]",
        threadAuthorIsBot: true,
        authorAssociation: "CONTRIBUTOR",
        allowedAuthors: "reviewer_or_maintainer",
      }).allowed,
    ).toBe(true);

    // maintainer mode requires OWNER/MEMBER/COLLABORATOR
    expect(
      isAuthorizedToDefer({
        requester: "bob",
        prAuthor: "alice",
        threadAuthor: "bob",
        threadAuthorIsBot: false,
        authorAssociation: "CONTRIBUTOR",
        allowedAuthors: "maintainer",
      }).allowed,
    ).toBe(false);
  });

  it("avoids false-positive label/decoration/optional/mid-sentence matches and enforces slash auth", () => {
    // Hyphenated words are not conventional labels
    expect(
      classifyThread(makeThread("Security-wise this looks fine.", { reviewState: "COMMENTED" }), 1, DEFAULT_CONFIG)
        .severity,
    ).toBe("needs_triage");
    expect(
      classifyThread(makeThread("Bug-free, LGTM", { reviewState: "COMMENTED" }), 1, DEFAULT_CONFIG).severity,
    ).toBe("needs_triage");

    // Substring "nit" inside words like sanitization/unit must not downgrade blocking labels
    expect(
      classifyThread(makeThread("security (input sanitization): sanitize SQL input"), 1, DEFAULT_CONFIG).severity,
    ).toBe("blocking");
    expect(
      classifyThread(makeThread("issue (unit tests): add edge-case tests"), 1, DEFAULT_CONFIG).severity,
    ).toBe("blocking");

    // Negated "optional" must not downgrade CHANGES_REQUESTED feedback
    expect(
      classifyThread(
        makeThread("This null check is not optional in production.", { reviewState: "CHANGES_REQUESTED" }),
        1,
        DEFAULT_CONFIG,
      ).severity,
    ).toBe("blocking");

    // Mid-sentence slash commands must not trigger overrides
    const midSentence = classifyThread(
      makeThread("blocking: keep guard", {
        replies: [
          { author: "bob", body: "Please do not /defer this yet" },
          { author: "bob", body: "We should not /non-blocking this either" },
        ],
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(midSentence.severity).toBe("blocking");
    expect(midSentence.deferPending).toBeUndefined();

    // Human comment forging a defer receipt marker must be ignored
    const spoofed = classifyThread(
      makeThread("blocking: real security bug", {
        replies: [
          {
            author: "alice",
            isBot: false,
            body: formatDeferReceiptMarker(999, "https://github.com/acme/demo/issues/999"),
          },
        ],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(spoofed.severity).toBe("blocking");
    expect(spoofed.isDeferred).toBe(false);

    // Unauthorized /blocking or PR-author self /non-blocking must be ignored
    const unauthSlash = classifyThread(
      makeThread("nit: minor rename", {
        replies: [{ author: "stranger", body: "/blocking" }],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(unauthSlash.severity).toBe("non_blocking");

    const selfDowngrade = classifyThread(
      makeThread("blocking: missing auth check", {
        replies: [{ author: "alice", body: "/non-blocking" }],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(selfDowngrade.severity).toBe("blocking");

    // AI critical issue with 💡 emoji stays blocking even when GraphQL login omits [bot]
    const aiCriticalWithBulb = classifyThread(
      makeThread("⚠️ Potential issue: SQL injection\n\n💡 Consider parameterized queries", {
        author: "coderabbitai",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(aiCriticalWithBulb.isBotOrigin).toBe(true);
    expect(aiCriticalWithBulb.severity).toBe("blocking");

    // Non-AI linter bot is not matched as an AI reviewer in known_bots
    const linterBot = classifyThread(
      makeThread("blocking: unused import detected", {
        author: "reviewdog",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(linterBot.isBotOrigin).toBe(false);
    expect(linterBot.severity).toBe("blocking");
  });

  it("never upgrades explicit AI nits containing 'debug' or 'error', ignores quoted/fenced commands, and supports PAT receipts", () => {
    const aiDebugNit = classifyThread(
      makeThread("nit: rename debugFlag and errorHandler", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(aiDebugNit.severity).toBe("non_blocking");

    const aiEmojiNit = classifyThread(
      makeThread("_🧹 Nitpick_: consider extracting errorCount helper", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(aiEmojiNit.severity).toBe("non_blocking");

    const aiNonBlockingDecoration = classifyThread(
      makeThread("suggestion (non-blocking): handle debug error logging later", {
        author: "cursor[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(aiNonBlockingDecoration.severity).toBe("non_blocking");

    // Quoted or fenced slash commands must be ignored
    const quotedAndFenced = classifyThread(
      makeThread("blocking: real bug", {
        replies: [
          { author: "bob", body: "> /defer\n```\n/non-blocking\n```\nStill needs a fix." },
        ],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(quotedAndFenced.severity).toBe("blocking");
    expect(quotedAndFenced.deferPending).toBeUndefined();

    // Unauthorized PR author /defer must NOT set deferPending
    const unauthorizedDefer = classifyThread(
      makeThread("blocking: real bug", {
        replies: [{ author: "alice", body: "/defer" }],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(unauthorizedDefer.deferPending).toBeUndefined();

    // PAT (non-bot trustedActorLogin) defer receipt marks thread deferred; DEFER_ERROR_MARKER clears pending
    const patDeferred = classifyThread(
      makeThread("blocking: real bug", {
        replies: [
          { author: "bob", body: "/defer" },
          {
            author: "carol-pat",
            isBot: false,
            body: `${formatDeferReceiptMarker(77, "https://github.com/acme/demo/issues/77")}\nDeferred`,
          },
        ],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
      { trustedActorLogin: "carol-pat" },
    );
    expect(patDeferred.severity).toBe("non_blocking");
    expect(patDeferred.isDeferred).toBe(true);
    expect(patDeferred.deferredIssueNumber).toBe(77);
  });

  it("classifies modern CodeRabbit, Gemini Code Assist, Cursor, and generic AI bot comments via structured badges only", () => {
    // CodeRabbit new format: Major -> blocking
    const crMajor = classifyThread(
      makeThread(
        "**🟠 Major** · **Functional Correctness** · **Quick win**\n\nRace condition when saving session state.",
        { author: "coderabbitai[bot]", isBot: true },
      ),
      1,
      DEFAULT_CONFIG,
    );
    expect(crMajor.severity).toBe("blocking");
    expect(crMajor.label).toBe("ai-major");
    expect(crMajor.summary).toBe("Race condition when saving session state.");

    // CodeRabbit Critical stays blocking even after ai_bot_policy.max_rounds (Round 3)
    const crCriticalR3 = classifyThread(
      makeThread("**🔴 Critical** · **Security**\n\nUnvalidated redirect URL.", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      3,
      DEFAULT_CONFIG,
    );
    expect(crCriticalR3.severity).toBe("blocking");
    expect(crCriticalR3.label).toBe("ai-critical");
    expect(crCriticalR3.suppressedByAiCap).toBe(false);

    // CodeRabbit Minor in "Security & privacy" category with "error"/"bug" inside code block & <details> prompt -> MUST remain non_blocking!
    const crMinorSecurityWithPrompt = classifyThread(
      makeThread(
        [
          "**🟡 Minor** · **Security & privacy** · **Quick win**",
          "",
          "Consider tightening error message phrasing.",
          "",
          "```ts",
          "// bug: check error handling",
          "```",
          "",
          "<details>",
          "<summary>🤖 Prompt for AI Agents</summary>",
          "",
          "Verify this potential issue and security bug in auth flow.",
          "</details>",
        ].join("\n"),
        { author: "coderabbitai[bot]", isBot: true },
      ),
      1,
      DEFAULT_CONFIG,
    );
    expect(crMinorSecurityWithPrompt.severity).toBe("non_blocking");
    expect(crMinorSecurityWithPrompt.label).toBe("ai-minor");

    // CodeRabbit Major with Trivial effort -> effort must NOT downgrade Major!
    const crMajorTrivialEffort = classifyThread(
      makeThread("**🟠 Major** · **Maintainability** · **Trivial**\n\nMissing null check.", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(crMajorTrivialEffort.severity).toBe("blocking");
    expect(crMajorTrivialEffort.label).toBe("ai-major");

    // CodeRabbit Trivial -> non_blocking
    const crTrivial = classifyThread(
      makeThread("**🔵 Trivial** · **Style**\n\nExtra blank line.", {
        author: "coderabbitai[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(crTrivial.severity).toBe("non_blocking");
    expect(crTrivial.label).toBe("ai-trivial");

    // CodeRabbit legacy pipe format
    expect(
      classifyThread(
        makeThread("_⚠️ Potential issue_ | _🟠 Major_\n\nMemory leak on reconnect.", {
          author: "coderabbitai[bot]",
          isBot: true,
        }),
        1,
        DEFAULT_CONFIG,
      ).severity,
    ).toBe("blocking");

    expect(
      classifyThread(
        makeThread("_⚠️ Potential issue_ | _🟡 Minor_\n\nPrefer const for immutable ref.", {
          author: "coderabbitai[bot]",
          isBot: true,
        }),
        1,
        DEFAULT_CONFIG,
      ).severity,
    ).toBe("non_blocking");

    // Gemini Code Assist badges
    const geminiHigh = classifyThread(
      makeThread(
        "![high](https://www.gstatic.com/codereviewagent/high-priority.svg)\n\nMissing bounds check on array index.",
        { author: "gemini-code-assist[bot]", isBot: true },
      ),
      1,
      DEFAULT_CONFIG,
    );
    expect(geminiHigh.severity).toBe("blocking");
    expect(geminiHigh.label).toBe("ai-high");
    expect(geminiHigh.summary).toBe("Missing bounds check on array index.");

    const geminiCritical = classifyThread(
      makeThread('<img src="x" alt="critical">\n\nSQL injection risk.', {
        author: "gemini-code-assist[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(geminiCritical.severity).toBe("blocking");

    const geminiMedium = classifyThread(
      makeThread("![medium](https://www.gstatic.com/codereviewagent/medium-priority.svg)\n\nCheck timeout handling.", {
        author: "gemini-code-assist[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    // medium is most of Gemini's output: folded into AI suggestions by default, opt back into triage
    expect(geminiMedium.severity).toBe("non_blocking");
    expect(geminiMedium.label).toBe("ai-medium");
    const geminiMediumTriage = classifyThread(
      makeThread("![medium](https://www.gstatic.com/codereviewagent/medium-priority.svg)\n\nCheck timeout handling.", {
        author: "gemini-code-assist[bot]",
        isBot: true,
      }),
      1,
      mergeConfig({ ai_bot_policy: { medium: "needs_triage" } }),
    );
    expect(geminiMediumTriage.severity).toBe("needs_triage");

    const geminiLow = classifyThread(
      makeThread("![low](https://www.gstatic.com/codereviewagent/low-priority.svg)\n\nUnused import.", {
        author: "gemini-code-assist[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(geminiLow.severity).toBe("non_blocking");

    // Unrated AI bot comment mentioning "bug workaround" -> collapsed ai-unrated in R1 (default), ai-capped in R3
    const copilotR1 = classifyThread(
      makeThread("You could simplify this bug workaround using Array.from.", {
        author: "copilot-pull-request-reviewer[bot]",
        isBot: true,
      }),
      1,
      DEFAULT_CONFIG,
    );
    expect(copilotR1.severity).toBe("non_blocking");
    expect(copilotR1.label).toBe("ai-unrated");

    // ai_bot_policy.unrated: needs_triage restores per-comment human confirmation
    const copilotTriage = classifyThread(
      makeThread("You could simplify this bug workaround using Array.from.", {
        author: "copilot-pull-request-reviewer[bot]",
        isBot: true,
      }),
      1,
      mergeConfig({ ai_bot_policy: { unrated: "needs_triage" } }),
    );
    expect(copilotTriage.severity).toBe("needs_triage");

    // A maintainer's /blocking reply promotes an unrated AI comment to Must fix
    const unratedThread = makeThread("Possible off-by-one in the pagination loop.", {
      author: "copilot-pull-request-reviewer[bot]",
      isBot: true,
      replies: [{ author: "bob", body: "/blocking" }],
    });
    unratedThread.comments[1]!.authorAssociation = "MEMBER";
    expect(classifyThread(unratedThread, 1, DEFAULT_CONFIG, "alice").severity).toBe("blocking");

    const copilotR3 = classifyThread(
      makeThread("You could simplify this bug workaround using Array.from.", {
        author: "copilot-pull-request-reviewer[bot]",
        isBot: true,
      }),
      3,
      DEFAULT_CONFIG,
    );
    expect(copilotR3.severity).toBe("non_blocking");
    expect(copilotR3.suppressedByAiCap).toBe(true);

    // extractSummary skips pure metadata header lines and strips <img> tags
    expect(
      extractSummary('<img src="badge.svg" alt="high" />\nActual problem description here.'),
    ).toBe("Actual problem description here.");
  });

  it("reads CodeRabbit severity from every header shape seen on real PRs (2025–2026)", () => {
    const cr = (body: string, round = 1) =>
      classifyThread(makeThread(body, { author: "coderabbitai[bot]", isBot: true }), round, DEFAULT_CONFIG);

    // Current format (Nov 2026+): <picture> icon inside the bold level badge, preceded by a hidden marker.
    const picture = (color: string, level: string) =>
      `<!-- coderabbit-ai-generated:v1 -->\n**<picture><img src="https://storage.googleapis.com/coderabbit_public_assets/review-comment-icons-v1/${color}-16.svg" width="16" height="16" align="absmiddle" alt=""></picture> ${level}** · **Functional Correctness** · **Quick win**\n\n**Translate the contribution copy.**`;
    expect(cr(picture("amber", "Minor")).severity).toBe("non_blocking");
    const current = cr(picture("orange", "Major"));
    expect(current.severity).toBe("blocking");
    expect(current.summary).toBe("Translate the contribution copy.");

    // Category-first format (Jul–Oct 2026): level is the second badge.
    const catFirstMajor = cr(
      "_🎯 Functional Correctness_ | _🟠 Major_ | _⚡ Quick win_\n\n**Register the `Deferred` before its coroutine starts.**\n\n`scope.async` can finish first.",
    );
    expect(catFirstMajor.severity).toBe("blocking");
    expect(catFirstMajor.label).toBe("ai-major");
    expect(catFirstMajor.summary).toMatch(/^Register the Deferred before/);
    expect(cr("_📐 Maintainability & Code Quality_ | _🔵 Trivial_ | _⚡ Quick win_\n\n**Rename x.**").severity).toBe(
      "non_blocking",
    );
    expect(cr("_🗄️ Data Integrity & Integration_ | _🟡 Minor_ | _🏋️ Heavy lift_\n\n**Set the APK size.**").label).toBe(
      "ai-minor",
    );
    // Past ai_bot_policy.max_rounds a Minor is capped, while a category-first Major still blocks.
    expect(cr("_🗄️ Data Integrity & Integration_ | _🟡 Minor_ | _🏋️ Heavy lift_\n\n**Set the APK size.**", 9).label).toBe(
      "ai-capped",
    );
    expect(cr("_🎯 Functional Correctness_ | _🟠 Major_ | _⚡ Quick win_\n\n**Fix it.**", 9).severity).toBe("blocking");

    // Legacy format (2025): `_⚠️ Potential issue_ | _🟠 Major_`.
    expect(cr("_⚠️ Potential issue_ | _🟠 Major_\n\n**Null check missing.**").severity).toBe("blocking");

    // A prose line that merely mentions "major" is not a badge row.
    expect(cr("This is a major refactor | consider splitting it into smaller PRs.").label).toBe("ai-unrated");
  });

  it("rejects defer receipts authored by unrelated third-party bots", () => {
    const spoofedByThirdPartyBot = classifyThread(
      makeThread("blocking: verify token expiry", {
        replies: [
          {
            author: "dependabot[bot]",
            isBot: true,
            body: formatDeferReceiptMarker(123, "https://github.com/acme/demo/issues/123"),
          },
        ],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(spoofedByThirdPartyBot.severity).toBe("blocking");
    expect(spoofedByThirdPartyBot.isDeferred).toBe(false);

    const acceptedByActionBot = classifyThread(
      makeThread("blocking: verify token expiry", {
        replies: [
          {
            author: "github-actions[bot]",
            isBot: true,
            body: formatDeferReceiptMarker(124, "https://github.com/acme/demo/issues/124"),
          },
        ],
      }),
      1,
      DEFAULT_CONFIG,
      "alice",
    );
    expect(acceptedByActionBot.severity).toBe("non_blocking");
    expect(acceptedByActionBot.isDeferred).toBe(true);
    expect(acceptedByActionBot.deferredIssueNumber).toBe(124);
  });

  it("strips nested <details> blocks completely when building summaries", () => {
    const body = [
      "<details>",
      "<summary>📝 Committable suggestion</summary>",
      "",
      "<details>",
      "<summary>🤖 Prompt for AI Agents</summary>",
      "In src/a.ts around line 3, fix it.",
      "</details>",
      "",
      "Leftover tail of the outer block.",
      "</details>",
      "",
      "Real finding: the cache key ignores the tenant id.",
    ].join("\n");
    expect(extractSummary(body)).toBe("Real finding: the cache key ignores the tenant id.");
    // An unclosed block still swallows the rest
    expect(extractSummary("Top line.\n<details><summary>x</summary>\nhidden")).toBe("Top line.");
  });

  it("recognizes Copilot under its REST login as well as its app login", () => {
    for (const author of ["Copilot", "copilot-pull-request-reviewer[bot]"]) {
      const res = classifyThread(
        makeThread("Consider extracting this loop into a helper.", { author, isBot: true }),
        1,
        DEFAULT_CONFIG,
      );
      expect(res.isBotOrigin).toBe(true);
      expect(res.label).toBe("ai-unrated");
    }
  });
});
