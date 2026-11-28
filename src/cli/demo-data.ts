import type { PullRequestSnapshot } from "../core/types.js";

/**
 * Realistic embedded PR dataset (including an infamous 11-round ping-pong PR!)
 * so anyone can run `pr-truce demo` offline in 1 second with zero setup.
 */
export function buildDemoPullRequests(): PullRequestSnapshot[] {
  const base = "acme/payments-api";

  // PR #412 — The infamous 6-round ping-pong PR with scope creep, AI nits, and a 5-reply thread
  const pr412: PullRequestSnapshot = {
    owner: "acme",
    repo: "payments-api",
    number: 412,
    title: "feat(billing): support idempotent webhook retries with backoff",
    url: `https://github.com/${base}/pull/412`,
    authorLogin: "alex",
    state: "OPEN",
    isDraft: false,
    createdAt: "2026-11-18T09:00:00Z",
    headSha: "abc1234567890",
    labels: [],
    requestedReviewers: ["jordan"],
    commits: [
      { sha: "c1", committedAt: "2026-11-18T09:05:00Z", authorLogin: "alex", changedFiles: ["src/webhooks/retry.ts", "src/webhooks/handler.ts"] },
      { sha: "c2", committedAt: "2026-11-18T14:00:00Z", authorLogin: "alex", changedFiles: ["src/webhooks/retry.ts"] },
      { sha: "c3", committedAt: "2026-11-19T10:30:00Z", authorLogin: "alex", changedFiles: ["src/webhooks/retry.ts"] },
      { sha: "c4", committedAt: "2026-11-20T11:00:00Z", authorLogin: "alex", changedFiles: ["src/webhooks/retry.ts"] },
      { sha: "c5", committedAt: "2026-11-21T15:00:00Z", authorLogin: "alex", changedFiles: ["src/webhooks/retry.ts"] },
    ],
    reviews: [
      { id: "r1", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-18T11:00:00Z", body: "Left a few comments." },
      { id: "r2", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-18T17:00:00Z", body: "Couple more things." },
      { id: "r3", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-19T14:00:00Z", body: "Still thinking about naming." },
      { id: "r4", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-20T16:00:00Z", body: "One more edge case." },
    ],
    threads: [
      {
        id: "t1",
        path: "src/webhooks/retry.ts",
        line: 42,
        isResolved: true,
        comments: [
          {
            id: "cm1",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "issue (blocking): Add a max retry cap and timeout to avoid an infinite retry loop when downstream returns 503.",
            createdAt: "2026-11-18T11:00:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r1`,
            reviewState: "CHANGES_REQUESTED",
          },
          {
            id: "cm2",
            authorLogin: "alex",
            authorIsBot: false,
            body: "Done in c2 — capped at 5 retries with exponential backoff and 10s timeout.",
            createdAt: "2026-11-18T14:05:00Z",
          },
        ],
      },
      {
        id: "t2",
        path: "src/webhooks/retry.ts",
        line: 67,
        isResolved: false,
        comments: [
          {
            id: "cm3",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "blocking: Guard against null or empty payload before parsing JSON, otherwise we throw an unhandled 500 error.",
            createdAt: "2026-11-18T11:00:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r2`,
            reviewState: "CHANGES_REQUESTED",
          },
          {
            id: "cm4",
            authorLogin: "alex",
            authorIsBot: false,
            body: "We already check `req.body` in the express middleware upstream, do we need it here too?",
            createdAt: "2026-11-18T14:10:00Z",
          },
          {
            id: "cm5",
            authorLogin: "jordan",
            authorIsBot: false,
            body: "Yes, the retry worker can be invoked directly from the queue without going through Express.",
            createdAt: "2026-11-18T17:01:00Z",
          },
          {
            id: "cm6",
            authorLogin: "alex",
            authorIsBot: false,
            body: "Good point, should it return a typed 400 error code or drop silently?",
            createdAt: "2026-11-19T10:35:00Z",
          },
          {
            id: "cm7",
            authorLogin: "jordan",
            authorIsBot: false,
            body: "Let's throw a typed `InvalidWebhookPayloadError` so dead-letter metrics capture it.",
            createdAt: "2026-11-19T14:02:00Z",
          },
        ],
      },
      {
        id: "t3",
        path: "src/webhooks/handler.ts",
        line: 19,
        isResolved: false,
        comments: [
          {
            id: "cm8",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "suggestion (non-blocking): While we're in this file, maybe extract the signature verifier into a separate helper class?",
            createdAt: "2026-11-19T14:03:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r3`,
            reviewState: "CHANGES_REQUESTED",
          },
        ],
      },
      {
        id: "t4",
        path: "src/webhooks/retry.ts",
        line: 12,
        isResolved: false,
        comments: [
          {
            id: "cm9",
            authorLogin: "coderabbitai[bot]",
            authorIsBot: true,
            body: "_🧹 Nitpick (assertive)_: Consider renaming `delayMs` to `backoffDelayMilliseconds` for readability.",
            createdAt: "2026-11-20T16:05:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r4`,
            reviewState: "COMMENTED",
          },
        ],
      },
      {
        id: "t5",
        path: "src/webhooks/retry.ts",
        line: 98,
        isResolved: false,
        comments: [
          {
            id: "cm10",
            authorLogin: "coderabbitai[bot]",
            authorIsBot: true,
            body: "_🛠️ Refactor suggestion_: You could use optional chaining here instead of an explicit `if` check.",
            createdAt: "2026-11-20T16:06:00Z",
            url: `https://github.com/${base}/pull/412#discussion_r5`,
            reviewState: "COMMENTED",
          },
        ],
      },
    ],
    issueComments: [],
  };

  // PR #409 — 4 rounds, merged after 5 days
  const pr409: PullRequestSnapshot = {
    owner: "acme",
    repo: "payments-api",
    number: 409,
    title: "fix(invoices): prevent N+1 query when exporting monthly PDFs",
    url: `https://github.com/${base}/pull/409`,
    authorLogin: "sam",
    state: "MERGED",
    isDraft: false,
    createdAt: "2026-11-10T10:00:00Z",
    mergedAt: "2026-11-15T16:00:00Z",
    headSha: "def456",
    labels: [],
    requestedReviewers: [],
    commits: [
      { sha: "d1", committedAt: "2026-11-10T10:10:00Z", authorLogin: "sam" },
      { sha: "d2", committedAt: "2026-11-11T09:00:00Z", authorLogin: "sam" },
      { sha: "d3", committedAt: "2026-11-12T11:00:00Z", authorLogin: "sam" },
      { sha: "d4", committedAt: "2026-11-14T15:00:00Z", authorLogin: "sam" },
    ],
    reviews: [
      { id: "r409-1", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-10T15:00:00Z", body: "" },
      { id: "r409-2", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-11T14:00:00Z", body: "" },
      { id: "r409-3", authorLogin: "jordan", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-13T10:00:00Z", body: "" },
      { id: "r409-4", authorLogin: "jordan", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-15T15:00:00Z", body: "LGTM" },
    ],
    threads: [
      {
        id: "t409-1",
        path: "src/invoices/export.ts",
        line: 55,
        isResolved: true,
        comments: [
          {
            id: "c409-1",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "issue: Batch the SQL query outside the loop to eliminate the N+1 query and add pagination limits.",
            createdAt: "2026-11-10T15:00:00Z",
            url: `https://github.com/${base}/pull/409#discussion_r1`,
            reviewState: "CHANGES_REQUESTED",
          },
        ],
      },
      {
        id: "t409-2",
        path: "src/invoices/export.ts",
        line: 88,
        isResolved: true,
        comments: [
          {
            id: "c409-2",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "blocking: Missing unit test covering the empty invoice edge case.",
            createdAt: "2026-11-11T14:00:00Z",
            url: `https://github.com/${base}/pull/409#discussion_r2`,
            reviewState: "CHANGES_REQUESTED",
          },
        ],
      },
      {
        id: "t409-3",
        path: "src/invoices/export.ts",
        line: 102,
        isResolved: true,
        comments: [
          {
            id: "c409-3",
            authorLogin: "jordan",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "nit: Replace console.log with the structured logger.",
            createdAt: "2026-11-13T10:00:00Z",
            url: `https://github.com/${base}/pull/409#discussion_r3`,
            reviewState: "COMMENTED",
          },
        ],
      },
    ],
    issueComments: [],
  };

  // PR #405 — 2 rounds, clean convergence
  const pr405: PullRequestSnapshot = {
    owner: "acme",
    repo: "payments-api",
    number: 405,
    title: "feat(auth): verify tenant RBAC before issuing refund tokens",
    url: `https://github.com/${base}/pull/405`,
    authorLogin: "alex",
    state: "MERGED",
    isDraft: false,
    createdAt: "2026-11-05T08:00:00Z",
    mergedAt: "2026-11-06T12:00:00Z",
    headSha: "ghi789",
    labels: [],
    requestedReviewers: [],
    commits: [
      { sha: "e1", committedAt: "2026-11-05T08:15:00Z", authorLogin: "alex" },
      { sha: "e2", committedAt: "2026-11-05T16:00:00Z", authorLogin: "alex" },
    ],
    reviews: [
      { id: "r405-1", authorLogin: "maya", authorIsBot: false, state: "CHANGES_REQUESTED", submittedAt: "2026-11-05T11:00:00Z", body: "" },
      { id: "r405-2", authorLogin: "maya", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-06T11:00:00Z", body: "Ship it!" },
    ],
    threads: [
      {
        id: "t405-1",
        path: "src/auth/refund.ts",
        line: 30,
        isResolved: true,
        comments: [
          {
            id: "c405-1",
            authorLogin: "maya",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "security: Handle null tenantId explicitly and return 403 instead of throwing an unhandled error.",
            createdAt: "2026-11-05T11:00:00Z",
            url: `https://github.com/${base}/pull/405#discussion_r1`,
            reviewState: "CHANGES_REQUESTED",
          },
        ],
      },
      {
        id: "t405-2",
        path: "src/auth/refund.ts",
        line: 74,
        isResolved: true,
        comments: [
          {
            id: "c405-2",
            authorLogin: "maya",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "issue: Please add a regression unit test for unauthorized cross-tenant refund attempts.",
            createdAt: "2026-11-05T11:01:00Z",
            url: `https://github.com/${base}/pull/405#discussion_r2`,
            reviewState: "CHANGES_REQUESTED",
          },
        ],
      },
      {
        id: "t405-3",
        path: "src/auth/refund.ts",
        line: 14,
        isResolved: true,
        comments: [
          {
            id: "c405-3",
            authorLogin: "cursor[bot]",
            authorIsBot: true,
            body: "nitpick: Consider sorting imports alphabetically.",
            createdAt: "2026-11-05T11:02:00Z",
            url: `https://github.com/${base}/pull/405#discussion_r3`,
            reviewState: "COMMENTED",
          },
        ],
      },
    ],
    issueComments: [],
  };

  // PR #401 — 1 round, fast ship
  const pr401: PullRequestSnapshot = {
    owner: "acme",
    repo: "payments-api",
    number: 401,
    title: "chore(ci): cache node_modules across workflow runs",
    url: `https://github.com/${base}/pull/401`,
    authorLogin: "maya",
    state: "MERGED",
    isDraft: false,
    createdAt: "2026-11-01T10:00:00Z",
    mergedAt: "2026-11-01T14:00:00Z",
    headSha: "jkl012",
    labels: [],
    requestedReviewers: [],
    commits: [{ sha: "f1", committedAt: "2026-11-01T10:05:00Z", authorLogin: "maya" }],
    reviews: [
      { id: "r401-1", authorLogin: "alex", authorIsBot: false, state: "APPROVED", submittedAt: "2026-11-01T13:30:00Z", body: "praise: Super clean!" },
    ],
    threads: [
      {
        id: "t401-1",
        path: "src/db/pool.ts",
        line: 22,
        isResolved: true,
        comments: [
          {
            id: "c401-1",
            authorLogin: "alex",
            authorIsBot: false,
            authorAssociation: "MEMBER",
            body: "nit: Remember to guard empty connection strings and log with structured logger instead of console.log.",
            createdAt: "2026-11-01T13:30:00Z",
            url: `https://github.com/${base}/pull/401#discussion_r1`,
            reviewState: "APPROVED",
          },
        ],
      },
    ],
    issueComments: [],
  };

  return [pr412, pr409, pr405, pr401];
}
