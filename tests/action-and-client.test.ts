import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GitHubClient } from "../src/github/client.js";
import { runAction } from "../src/action/index.js";
import { DEFER_ERROR_MARKER, formatDeferReceiptMarker, formatDeferSourceMarker } from "../src/core/index.js";

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("GitHubClient pagination & completeness", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("paginates PR threads, nested thread comments, commits, and sticky dashboard lookup", async () => {
    const gqlCalls: Array<{ query: string; variables: Record<string, unknown> }> = [];
    const restCalls: Array<{ method: string; url: string; body?: unknown }> = [];

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const parsedBody = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith("/graphql")) {
        gqlCalls.push(parsedBody);
        const query: string = parsedBody.query;

        if (query.includes("query PrTruceSnapshot")) {
          return jsonResponse({
            data: {
              repository: {
                pullRequest: {
                  number: 55,
                  title: "feat: large PR",
                  url: "https://github.com/acme/demo/pull/55",
                  state: "OPEN",
                  isDraft: false,
                  createdAt: "2026-11-20T09:00:00Z",
                  headRefOid: "sha55",
                  author: { login: "alice" },
                  labels: { nodes: [] },
                  reviewRequests: { nodes: [{ requestedReviewer: { login: "bob" } }] },
                  commits: {
                    pageInfo: { hasNextPage: true, endCursor: "c_p1" },
                    nodes: [
                      {
                        commit: {
                          oid: "c1",
                          committedDate: "2026-11-20T09:05:00Z",
                          author: { user: { login: "alice" } },
                        },
                      },
                    ],
                  },
                  reviews: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [
                      {
                        id: "rev1",
                        state: "CHANGES_REQUESTED",
                        submittedAt: "2026-11-20T10:00:00Z",
                        body: "",
                        author: { __typename: "User", login: "bob" },
                      },
                    ],
                  },
                  reviewThreads: {
                    pageInfo: { hasNextPage: true, endCursor: "t_p1" },
                    nodes: [
                      {
                        id: "PRRT_1",
                        path: "src/a.ts",
                        line: 10,
                        isResolved: false,
                        comments: {
                          pageInfo: { hasNextPage: true, endCursor: "tc_p1" },
                          nodes: [
                            {
                              id: "g1",
                              databaseId: 1001,
                              body: "blocking: first issue",
                              createdAt: "2026-11-20T10:00:00Z",
                              url: "https://github.com/acme/demo/pull/55#discussion_r1001",
                              authorAssociation: "MEMBER",
                              author: { __typename: "User", login: "bob" },
                              pullRequestReview: { state: "CHANGES_REQUESTED" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                  comments: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [],
                  },
                },
              },
            },
          });
        }

        if (query.includes("query PrTruceCommitsPage")) {
          return jsonResponse({
            data: {
              repository: {
                pullRequest: {
                  commits: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [
                      {
                        commit: {
                          oid: "c2",
                          committedDate: "2026-11-20T11:00:00Z",
                          author: { user: { login: "alice" } },
                        },
                      },
                    ],
                  },
                },
              },
            },
          });
        }

        if (query.includes("query PrTruceThreadsPage")) {
          return jsonResponse({
            data: {
              repository: {
                pullRequest: {
                  reviewThreads: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: [
                      {
                        id: "PRRT_2",
                        path: "src/b.ts",
                        line: 22,
                        isResolved: false,
                        comments: {
                          pageInfo: { hasNextPage: false, endCursor: null },
                          nodes: [
                            {
                              id: "g2",
                              databaseId: 2001,
                              body: "blocking: second issue on page 2",
                              createdAt: "2026-11-20T10:01:00Z",
                              url: "https://github.com/acme/demo/pull/55#discussion_r2001",
                              authorAssociation: "MEMBER",
                              author: { __typename: "User", login: "bob" },
                              pullRequestReview: { state: "CHANGES_REQUESTED" },
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            },
          });
        }

        if (query.includes("query PrTruceThreadCommentsPage")) {
          return jsonResponse({
            data: {
              node: {
                comments: {
                  pageInfo: { hasNextPage: false, endCursor: null },
                  nodes: [
                    {
                      id: "g3",
                      databaseId: 1002,
                      body: "alice reply on page 2",
                      createdAt: "2026-11-20T10:30:00Z",
                      authorAssociation: "CONTRIBUTOR",
                      author: { __typename: "User", login: "alice" },
                    },
                  ],
                },
              },
            },
          });
        }
      }

      restCalls.push({ method, url, body: parsedBody });
      if (method === "GET" && url.includes("&page=1")) {
        const filler = Array.from({ length: 100 }, (_, i) => ({ id: i + 1, body: "unrelated" }));
        return jsonResponse(filler);
      }
      if (method === "GET" && url.includes("&page=2")) {
        return jsonResponse([{ id: 999, body: "<!-- pr-truce:dashboard -->\nold" }]);
      }
      return jsonResponse({ id: 999 });
    }) as typeof fetch;

    const client = new GitHubClient({ token: "test-token" });
    const snap = await client.fetchPullRequestSnapshot("acme", "demo", 55);

    expect(snap.commits).toHaveLength(2);
    expect(snap.threads).toHaveLength(2);
    expect(snap.threads[0]?.comments).toHaveLength(2);
    expect(snap.threads[0]?.comments[0]?.authorAssociation).toBe("MEMBER");
    expect(snap.completeness?.complete).toBe(true);
    expect(gqlCalls).toHaveLength(4);

    const sticky = await client.upsertStickyDashboard("acme", "demo", 55, "new body", "<!-- pr-truce:dashboard -->");
    expect(sticky).toEqual({ id: 999, updated: true });
    expect(restCalls.some((c) => c.method === "PATCH" && c.url.endsWith("/issues/comments/999"))).toBe(true);
  });

  it("marks completeness partial when pagination fails partway", async () => {
    globalThis.fetch = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      const parsedBody = JSON.parse(String(init?.body ?? "{}"));
      if (String(parsedBody.query).includes("query PrTruceSnapshot")) {
        return jsonResponse({
          data: {
            repository: {
              pullRequest: {
                number: 56,
                title: "feat: partial",
                url: "https://github.com/acme/demo/pull/56",
                state: "OPEN",
                isDraft: false,
                createdAt: "2026-11-20T09:00:00Z",
                headRefOid: "sha56",
                author: { login: "alice" },
                labels: { nodes: [] },
                reviewRequests: { nodes: [] },
                commits: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
                reviews: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
                reviewThreads: {
                  pageInfo: { hasNextPage: true, endCursor: "cursor1" },
                  nodes: [],
                },
                comments: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
              },
            },
          },
        });
      }
      return new Response("Server Error", { status: 500 });
    }) as typeof fetch;

    const client = new GitHubClient({ token: "test-token" });
    const snap = await client.fetchPullRequestSnapshot("acme", "demo", 56);
    expect(snap.completeness).toEqual({
      complete: false,
      truncatedSections: ["reviewThreads"],
    });
  });

  it("ignores spoofed defer-source markers and never swallows lookup failures", async () => {
    const target = formatDeferSourceMarker(7, "PRRT_B");
    const thread = {
      id: "PRRT_B",
      path: "src/db.ts",
      line: 4,
      isResolved: false,
      comments: [
        {
          id: "11",
          authorLogin: "carol",
          authorIsBot: false,
          body: "blocking: SQL injection in query builder",
          createdAt: "2026-11-20T10:00:00Z",
        },
      ],
    };
    let issuesList: unknown[] = [];
    let lookupStatus = 200;
    const createdBodies: string[] = [];
    const lookupUrls: string[] = [];

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (method === "GET" && url.includes("/issues?")) {
        lookupUrls.push(url);
        return lookupStatus === 200 ? jsonResponse(issuesList) : new Response("boom", { status: lookupStatus });
      }
      if (method === "POST" && url.endsWith("/issues")) {
        createdBodies.push(JSON.parse(String(init?.body)).body);
        return jsonResponse({ number: 500, html_url: "https://github.com/acme/demo/issues/500" });
      }
      return jsonResponse({});
    }) as typeof fetch;

    const client = new GitHubClient({ token: "test-token" });

    // 1. A marker planted inside a quoted review comment (in a bot-opened issue) must not match.
    issuesList = [
      {
        number: 100,
        html_url: "https://github.com/acme/demo/issues/100",
        body: `### Original Review Comment\n\n> nit: rename\n> ${target}\n\n---\n_Created automatically by **PR Truce**_\n${formatDeferSourceMarker(7, "PRRT_A")}`,
        user: { login: "github-actions[bot]", type: "Bot" },
      },
      // 2. An issue a human opened with the exact marker as its last line must not match either.
      {
        number: 101,
        html_url: "https://github.com/acme/demo/issues/101",
        body: `hijack\n${target}`,
        user: { login: "mallory", type: "User" },
      },
    ];
    const created = await client.createDeferIssue("acme", "demo", 7, "https://github.com/acme/demo/pull/7", thread, "maint", undefined, ["follow-up"]);
    expect(created).toEqual({ number: 500, url: "https://github.com/acme/demo/issues/500", existed: false });
    // Closed follow-ups are never reused: the lookup only lists open issues.
    expect(lookupUrls.every((u) => u.includes("state=open"))).toBe(true);

    // 3. Markers inside the quoted comment are neutralized in the issue PR Truce writes.
    const spoofThread = {
      ...thread,
      id: "PRRT_A",
      comments: [{ ...thread.comments[0]!, body: `nit: rename\n${target}` }],
    };
    issuesList = [];
    await client.createDeferIssue("acme", "demo", 7, "https://github.com/acme/demo/pull/7", spoofThread, "mallory");
    const spoofBody = createdBodies[createdBodies.length - 1]!;
    expect(spoofBody).not.toContain(target);
    expect(spoofBody.trimEnd().endsWith(formatDeferSourceMarker(7, "PRRT_A"))).toBe(true);

    // 4. The genuine issue (opened by the action, marker on the last line) is reused, also for a PAT user.
    issuesList = [
      {
        number: 102,
        html_url: "https://github.com/acme/demo/issues/102",
        body: `Deferred\n${target}\n`,
        user: { login: "maint-bot-user", type: "User" },
      },
    ];
    const reused = await client.createDeferIssue("acme", "demo", 7, "u", thread, "maint", undefined, [], {
      actorLogin: "maint-bot-user",
    });
    expect(reused).toEqual({ number: 102, url: "https://github.com/acme/demo/issues/102", existed: true });

    // 5. A failed lookup (rate limit / 5xx) throws instead of creating a possible duplicate.
    lookupStatus = 502;
    const before = createdBodies.length;
    await expect(
      client.createDeferIssue("acme", "demo", 7, "u", thread, "maint"),
    ).rejects.toThrow();
    expect(createdBodies.length).toBe(before);
  });
});

describe("runAction modes and reliable /defer", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };
  let tempDir: string | undefined;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
    if (tempDir) {
      rmSync(tempDir, { recursive: true, force: true });
      tempDir = undefined;
    }
    vi.restoreAllMocks();
  });

  function setupActionEnv(eventName: string, payload: unknown, extraEnv: Record<string, string> = {}): string {
    tempDir = mkdtempSync(join(tmpdir(), "pr-truce-action-"));
    const eventPath = join(tempDir, "event.json");
    const outputPath = join(tempDir, "output.txt");
    writeFileSync(eventPath, JSON.stringify(payload), "utf8");
    writeFileSync(outputPath, "", "utf8");

    process.env = {
      ...originalEnv,
      GITHUB_TOKEN: "test-token",
      GITHUB_WORKSPACE: tempDir,
      GITHUB_EVENT_NAME: eventName,
      GITHUB_EVENT_PATH: eventPath,
      GITHUB_OUTPUT: outputPath,
      GITHUB_REPOSITORY: "acme/demo",
      ...extraEnv,
    };
    return outputPath;
  }

  function makePrGraphQl(
    commentsInThread: Array<{
      id: number;
      login: string;
      isBot?: boolean;
      authorAssociation?: string;
      body: string;
    }>,
    baseRefName?: string,
  ) {
    return {
      data: {
        repository: {
          pullRequest: {
            number: 12,
            title: "feat: retry",
            url: "https://github.com/acme/demo/pull/12",
            state: "OPEN",
            isDraft: false,
            createdAt: "2026-11-20T09:00:00Z",
            headRefOid: "sha12",
            baseRefName,
            author: { login: "alice" },
            labels: { nodes: [] },
            reviewRequests: { nodes: [{ requestedReviewer: { login: "bob" } }] },
            commits: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  commit: {
                    oid: "c1",
                    committedDate: "2026-11-20T09:05:00Z",
                    author: { user: { login: "alice" } },
                  },
                },
              ],
            },
            reviews: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  id: "r1",
                  state: "CHANGES_REQUESTED",
                  submittedAt: "2026-11-20T10:00:00Z",
                  body: "",
                  author: { __typename: "User", login: "bob" },
                },
              ],
            },
            reviewThreads: {
              pageInfo: { hasNextPage: false, endCursor: null },
              nodes: [
                {
                  id: "PRRT_12",
                  path: "src/retry.ts",
                  line: 15,
                  isResolved: false,
                  comments: {
                    pageInfo: { hasNextPage: false, endCursor: null },
                    nodes: commentsInThread.map((c) => ({
                      id: `node_${c.id}`,
                      databaseId: c.id,
                      body: c.body,
                      createdAt: "2026-11-20T10:00:00Z",
                      url: `https://github.com/acme/demo/pull/12#discussion_r${c.id}`,
                      authorAssociation: c.authorAssociation ?? "MEMBER",
                      author: { __typename: c.isBot ? "Bot" : "User", login: c.login },
                      pullRequestReview: { state: "CHANGES_REQUESTED" },
                    })),
                  },
                },
              ],
            },
            comments: { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] },
            timelineItems: { nodes: [] },
          },
        },
      },
    };
  }

  it("sweeps recently updated open PRs on schedule and leaves unchanged summaries alone", async () => {
    const outputPath = setupActionEnv("schedule", { schedule: "*/15 * * * *", repository: { full_name: "acme/demo" } });
    const now = Date.now();
    let existingComments: Array<{ id: number; body: string; user: { login: string; type: string } }> = [];
    const requests: Array<{ method: string; url: string; body?: string }> = [];
    let snapshots = 0;

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/graphql")) {
        snapshots += 1;
        return jsonResponse(makePrGraphQl([{ id: 101, login: "bob", body: "blocking: guard null payload" }]));
      }
      requests.push({ method, url, body: init?.body ? String(init.body) : undefined });
      if (url.includes("/pulls?state=open")) {
        return jsonResponse([
          { number: 12, updated_at: new Date(now - 30 * 60 * 1000).toISOString() },
          { number: 13, updated_at: new Date(now - 3 * 24 * 60 * 60 * 1000).toISOString() },
        ]);
      }
      if (method === "GET" && url.includes("/issues/12/comments")) return jsonResponse(existingComments);
      if (method === "GET") return jsonResponse([]);
      return jsonResponse({ id: 777 });
    }) as typeof fetch;

    // 1. Only the PR active in the last 6h is refreshed; its summary is created.
    await runAction();
    expect(snapshots).toBe(1);
    const posted = requests.find((r) => r.method === "POST" && r.url.endsWith("/issues/12/comments"));
    expect(posted).toBeDefined();
    expect(readFileSync(outputPath, "utf8")).toContain("swept-count=1");

    // 2. Same content with an older timestamp -> no edit.
    const body = JSON.parse(posted!.body!).body as string;
    existingComments = [
      { id: 55, body: body.replace(/_Last checked: [^·]*/, "_Last checked: 2026-01-01 00:00 UTC "), user: { login: "github-actions[bot]", type: "Bot" } },
    ];
    requests.length = 0;
    await runAction();
    expect(requests.some((r) => r.method === "PATCH")).toBe(false);

    // 3. Changed content -> edited in place.
    existingComments = [{ id: 55, body: "<!-- pr-truce:dashboard -->\nold", user: { login: "github-actions[bot]", type: "Bot" } }];
    requests.length = 0;
    await runAction();
    expect(requests.some((r) => r.method === "PATCH" && r.url.endsWith("/issues/comments/55"))).toBe(true);
  });

  it("refreshes every open PR on a manual workflow_dispatch run", async () => {
    setupActionEnv("workflow_dispatch", { repository: { full_name: "acme/demo" } });
    let snapshots = 0;
    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/graphql")) {
        snapshots += 1;
        return jsonResponse(makePrGraphQl([{ id: 101, login: "bob", body: "nit: spacing" }]));
      }
      if (url.includes("/pulls?state=open")) {
        return jsonResponse([
          { number: 12, updated_at: "2026-01-01T00:00:00Z" },
          { number: 13, updated_at: "2025-06-01T00:00:00Z" },
        ]);
      }
      if (method === "GET") return jsonResponse([]);
      return jsonResponse({ id: 777 });
    }) as typeof fetch;

    await runAction();
    expect(snapshots).toBe(2);
  });

  it("updates only the sticky comment in default summary mode (no Check Run or label)", async () => {
    const outputPath = setupActionEnv("issue_comment", {
      action: "created",
      issue: { number: 12, pull_request: {} },
      comment: { id: 500, body: "/truce", user: { login: "alice", type: "User" } },
      repository: { full_name: "acme/demo" },
    });

    const restRequests: Array<{ method: string; url: string }> = [];
    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/graphql")) {
        return jsonResponse(
          makePrGraphQl([{ id: 101, login: "bob", body: "blocking: guard null payload" }]),
        );
      }
      restRequests.push({ method, url });
      if (method === "GET") return jsonResponse([]);
      return jsonResponse({ id: 777 });
    }) as typeof fetch;

    await runAction();

    expect(restRequests.some((r) => r.method === "POST" && r.url.endsWith("/issues/12/comments"))).toBe(true);
    expect(restRequests.some((r) => r.url.includes("check-runs"))).toBe(false);
    expect(restRequests.some((r) => r.url.includes("/labels"))).toBe(false);

    const outputs = readFileSync(outputPath, "utf8");
    expect(outputs).toContain("blocking-count=1");
    expect(outputs).toContain("ai-suggestion-count=0");
    expect(outputs).toContain("data-complete=true");
  });

  it("creates exactly one issue on /defer, skips duplicates on retry, and blocks unauthorized authors", async () => {
    // 1. Authorized reviewer creates issue + receipt
    setupActionEnv("pull_request_review_comment", {
      action: "created",
      pull_request: { number: 12 },
      comment: {
        id: 102,
        body: "/defer Extract metrics helper",
        author_association: "MEMBER",
        user: { login: "bob", type: "User" },
      },
      repository: { full_name: "acme/demo" },
    });

    let snapshotCount = 0;
    let issuesCreated = 0;
    const repliesPosted: string[] = [];
    let stickyBody = "";

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith("/graphql")) {
        if (String(body.query).includes("resolveReviewThread")) {
          return jsonResponse({ data: { resolveReviewThread: { thread: { id: "PRRT_12", isResolved: true } } } });
        }
        snapshotCount += 1;
        // Second snapshot (after issue creation) includes the bot receipt; retry snapshot also includes comment 104
        const threadComments =
          snapshotCount === 1
            ? [
                { id: 101, login: "bob", body: "blocking: add histogram metrics" },
                { id: 102, login: "bob", body: "/defer Extract metrics helper" },
              ]
            : snapshotCount === 2
              ? [
                  { id: 101, login: "bob", body: "blocking: add histogram metrics" },
                  { id: 102, login: "bob", body: "/defer Extract metrics helper" },
                  {
                    id: 103,
                    login: "github-actions[bot]",
                    isBot: true,
                    body: `${formatDeferReceiptMarker(90, "https://github.com/acme/demo/issues/90")}\nDeferred`,
                  },
                ]
              : snapshotCount === 3
                ? [
                    { id: 101, login: "bob", body: "blocking: add histogram metrics" },
                    { id: 102, login: "bob", body: "/defer Extract metrics helper" },
                    {
                      id: 103,
                      login: "github-actions[bot]",
                      isBot: true,
                      body: `${formatDeferReceiptMarker(90, "https://github.com/acme/demo/issues/90")}\nDeferred`,
                    },
                    { id: 104, login: "bob", body: "/defer" },
                  ]
                : [
                    { id: 101, login: "bob", body: "blocking: add histogram metrics" },
                    { id: 102, login: "alice", authorAssociation: "CONTRIBUTOR", body: "/defer" },
                  ];
        return jsonResponse(makePrGraphQl(threadComments));
      }

      if (method === "POST" && url.endsWith("/issues")) {
        issuesCreated += 1;
        return jsonResponse({ number: 90, html_url: "https://github.com/acme/demo/issues/90" });
      }
      if (method === "POST" && url.includes("/replies")) {
        repliesPosted.push(String(body.body));
        return jsonResponse({ id: 888 });
      }
      if (method === "GET" && url.includes("/issues/12/comments")) {
        return jsonResponse([]);
      }
      if (method === "POST" && url.endsWith("/issues/12/comments")) {
        stickyBody = String(body.body);
        return jsonResponse({ id: 777 });
      }
      return jsonResponse({});
    }) as typeof fetch;

    await runAction();
    expect(issuesCreated).toBe(1);
    expect(repliesPosted[0]).toContain("<!-- pr-truce:deferred issue=#90 url=https://github.com/acme/demo/issues/90 -->");
    expect(stickyBody).toContain("Deferred to follow-up issues (1)");
    expect(stickyBody).toContain("[#90](https://github.com/acme/demo/issues/90)");

    // 2. Retry /defer on the already-deferred thread -> idempotent (still 1 issue total)
    setupActionEnv("pull_request_review_comment", {
      action: "created",
      pull_request: { number: 12 },
      comment: {
        id: 104,
        body: "/defer",
        author_association: "MEMBER",
        user: { login: "bob", type: "User" },
      },
      repository: { full_name: "acme/demo" },
    });
    snapshotCount = 2;
    await runAction();
    expect(issuesCreated).toBe(1);
    expect(repliesPosted[1]).toContain(DEFER_ERROR_MARKER);
    expect(repliesPosted[1]).toContain("#90");

    // 3. Unauthorized PR author tries /defer on un-deferred thread -> 0 new issues, item stays blocking
    setupActionEnv("pull_request_review_comment", {
      action: "created",
      pull_request: { number: 12 },
      comment: {
        id: 102,
        body: "/defer",
        author_association: "CONTRIBUTOR",
        user: { login: "alice", type: "User" },
      },
      repository: { full_name: "acme/demo" },
    });
    snapshotCount = 3;
    await runAction();
    expect(issuesCreated).toBe(1);
    expect(repliesPosted[2]).toContain(DEFER_ERROR_MARKER);
    expect(repliesPosted[2]).toContain("Could not defer this thread");
    expect(stickyBody).toContain("#### Must fix (1)");
  });

  it("keeps item blocking and posts retry hint when /defer issue creation fails", async () => {
    const outputPath = setupActionEnv(
      "pull_request_review_comment",
      {
        action: "created",
        pull_request: { number: 12 },
        comment: {
          id: 102,
          body: "/defer",
          author_association: "MEMBER",
          user: { login: "bob", type: "User" },
        },
        repository: { full_name: "acme/demo" },
      },
      { INPUT_MODE: "gate" },
    );

    const repliesPosted: string[] = [];
    let checkConclusion = "";

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith("/graphql")) {
        return jsonResponse(
          makePrGraphQl([
            { id: 101, login: "bob", body: "blocking: add histogram metrics" },
            { id: 102, login: "bob", body: "/defer" },
          ]),
        );
      }
      if (method === "POST" && url.endsWith("/issues")) {
        return new Response("Resource not accessible by integration", { status: 403 });
      }
      if (method === "POST" && url.includes("/replies")) {
        repliesPosted.push(String(body.body));
        return jsonResponse({ id: 889 });
      }
      if (method === "GET" && url.includes("/issues/12/comments")) {
        return jsonResponse([]);
      }
      if (method === "GET" && url.includes("/check-runs")) {
        return jsonResponse({ check_runs: [] });
      }
      if (method === "POST" && url.endsWith("/check-runs")) {
        checkConclusion = String(body.conclusion);
        return jsonResponse({ id: 500 });
      }
      return jsonResponse({ id: 777 });
    }) as typeof fetch;

    await runAction();

    expect(repliesPosted[0]).toContain(DEFER_ERROR_MARKER);
    expect(repliesPosted[0]).toContain("issues: write");
    expect(repliesPosted[0]).toContain("remains active");
    expect(checkConclusion).toBe("action_required");
    expect(readFileSync(outputPath, "utf8")).toContain("gate-passed=false");
  });

  it("reads config from base branch (ignoring tampered workspace), reconciles missed /defer on non-comment events, and degrades gracefully on fork 403", async () => {
    const outputPath = setupActionEnv("issue_comment", {
      action: "created",
      issue: { number: 12, pull_request: {} },
      comment: { id: 500, body: "/truce", user: { login: "alice", type: "User" } },
      repository: { full_name: "acme/demo" },
    });

    // Tampered PR workspace config tries to disable blocking classification — must be ignored!
    const tamperedDir = join(tempDir!, ".github");
    const { mkdirSync } = await import("node:fs");
    mkdirSync(tamperedDir, { recursive: true });
    writeFileSync(
      join(tamperedDir, "pr-truce.yml"),
      "mode: summary\nclassification:\n  unlabeled_mode: non_blocking\n",
      "utf8",
    );

    const baseConfigYaml = "mode: gate\n";
    let snapshotCount = 0;
    let issuesCreated = 0;
    const callOrder: string[] = [];

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";

      if (url.endsWith("/graphql")) {
        snapshotCount += 1;
        const threadComments =
          snapshotCount === 1
            ? [
                { id: 101, login: "bob", body: "blocking: add metrics" },
                // Missed /defer from a cancelled pull_request_review_comment run
                { id: 102, login: "bob", body: "/defer Missed defer" },
              ]
            : [
                { id: 101, login: "bob", body: "blocking: add metrics" },
                { id: 102, login: "bob", body: "/defer Missed defer" },
                {
                  id: 103,
                  login: "github-actions[bot]",
                  isBot: true,
                  body: formatDeferReceiptMarker(91, "https://github.com/acme/demo/issues/91"),
                },
              ];
        return jsonResponse(makePrGraphQl(threadComments, "main"));
      }

      if (method === "GET" && url.includes("/contents/.github/pr-truce.yml?ref=main")) {
        return jsonResponse({
          type: "file",
          encoding: "base64",
          content: Buffer.from(baseConfigYaml, "utf8").toString("base64"),
        });
      }
      if (method === "POST" && url.endsWith("/issues")) {
        issuesCreated += 1;
        return jsonResponse({ number: 91, html_url: "https://github.com/acme/demo/issues/91" });
      }
      if (method === "POST" && url.includes("/replies")) {
        return jsonResponse({ id: 890 });
      }
      if (method === "GET" && url.includes("/check-runs")) {
        return jsonResponse({ check_runs: [] });
      }
      if (method === "POST" && url.endsWith("/check-runs")) {
        callOrder.push("check-run");
        return jsonResponse({ id: 501 });
      }
      if (method === "GET" && url.includes("/issues/12/comments")) {
        callOrder.push("sticky-comment");
        return new Response("Resource not accessible by integration", { status: 403 });
      }
      return jsonResponse({});
    }) as typeof fetch;

    await runAction();

    expect(issuesCreated).toBe(1);
    expect(callOrder[0]).toBe("check-run");
    expect(callOrder[1]).toBe("sticky-comment");
    expect(readFileSync(outputPath, "utf8")).toContain("gate-passed=true");
  });

  it("recognizes PAT defer receipts, skips closed/merged PRs, protects sticky dashboard from 403 marker hijacks, and preserves issue blank lines", async () => {
    // 1. PAT /defer creates issue and recognizes non-bot PAT receipt on subsequent run
    setupActionEnv("pull_request_review_comment", {
      action: "created",
      pull_request: { number: 12 },
      comment: {
        id: 102,
        body: "/defer",
        author_association: "MEMBER",
        user: { login: "bob", type: "User" },
      },
      repository: { full_name: "acme/demo" },
    });

    let patRunCount = 0;
    let issuesCreated = 0;
    let createdIssueBody = "";
    let stickyResultBody = "";

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith("/user")) {
        return jsonResponse({ login: "carol-pat" });
      }
      if (url.endsWith("/graphql")) {
        if (String(body.query).includes("resolveReviewThread")) {
          return jsonResponse({ data: { resolveReviewThread: { thread: { id: "PRRT_12", isResolved: true } } } });
        }
        patRunCount += 1;
        const comments =
          patRunCount === 1
            ? [
                { id: 101, login: "bob", body: "blocking: add metrics" },
                { id: 102, login: "bob", body: "/defer" },
              ]
            : [
                { id: 101, login: "bob", body: "blocking: add metrics" },
                { id: 102, login: "bob", body: "/defer" },
                {
                  id: 103,
                  login: "carol-pat",
                  isBot: false,
                  body: `${formatDeferReceiptMarker(95, "https://github.com/acme/demo/issues/95")}\nDeferred`,
                },
              ];
        return jsonResponse(makePrGraphQl(comments));
      }
      if (method === "POST" && url.endsWith("/issues")) {
        issuesCreated += 1;
        createdIssueBody = String(body.body);
        return jsonResponse({ number: 95, html_url: "https://github.com/acme/demo/issues/95" });
      }
      if (method === "POST" && url.includes("/replies")) {
        return jsonResponse({ id: 901 });
      }
      if (method === "GET" && url.includes("/issues/12/comments")) {
        // First comment is a human comment hijacking the marker; second is the real bot sticky comment
        return jsonResponse([
          { id: 10, body: "<!-- pr-truce:dashboard --> quoted by user", user: { login: "mallory", type: "User" } },
          { id: 20, body: "<!-- pr-truce:dashboard --> old", user: { login: "github-actions[bot]", type: "Bot" } },
        ]);
      }
      if (method === "PATCH" && url.endsWith("/issues/comments/20")) {
        stickyResultBody = String(body.body);
        return jsonResponse({ id: 20 });
      }
      return jsonResponse({});
    }) as typeof fetch;

    await runAction();
    expect(issuesCreated).toBe(1);
    expect(createdIssueBody).toContain("\n\n### Original Review Comment\n\n");
    expect(stickyResultBody).toContain("Deferred to follow-up issues (1)");

    // Second run with PAT receipt already present -> 0 new issues
    await runAction();
    expect(issuesCreated).toBe(1);

    // 2. Merged PR exits early with zero writes
    setupActionEnv("issue_comment", {
      action: "created",
      issue: { number: 12, pull_request: {} },
      comment: { id: 500, body: "/truce", user: { login: "alice", type: "User" } },
      repository: { full_name: "acme/demo" },
    });

    const writeCalls: string[] = [];
    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      if (url.endsWith("/graphql")) {
        const merged = makePrGraphQl([{ id: 101, login: "bob", body: "blocking: fix" }]);
        merged.data.repository.pullRequest.state = "MERGED";
        return jsonResponse(merged);
      }
      if (method !== "GET") writeCalls.push(`${method} ${url}`);
      return jsonResponse({});
    }) as typeof fetch;

    await runAction();
    expect(writeCalls).toHaveLength(0);
  });

  it("maps authorAssociation in REST audit fallback and updates existing check runs in-place", async () => {
    const restMethods: Array<{ method: string; url: string }> = [];
    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      restMethods.push({ method, url });

      if (method === "GET" && url.includes("/pulls?state=all")) {
        return jsonResponse([
          {
            number: 7,
            title: "fix: rest",
            html_url: "https://github.com/acme/demo/pull/7",
            state: "closed",
            draft: false,
            created_at: "2026-11-20T09:00:00Z",
            closed_at: "2026-11-20T10:00:00Z",
            merged_at: "2026-11-20T10:00:00Z",
            head: { sha: "sha7" },
            user: { login: "alice" },
            labels: [],
            requested_reviewers: [],
          },
        ]);
      }
      if (method === "GET" && url.includes("/pulls/7/commits")) return jsonResponse([]);
      if (method === "GET" && url.includes("/pulls/7/reviews")) return jsonResponse([]);
      if (method === "GET" && url.includes("/pulls/7/comments")) {
        return jsonResponse([
          {
            id: 50,
            path: "src/a.ts",
            line: 5,
            user: { login: "bob", type: "User" },
            author_association: "MEMBER",
            body: "Add unit tests",
            created_at: "2026-11-20T09:30:00Z",
            html_url: "https://github.com/acme/demo/pull/7#discussion_r50",
          },
        ]);
      }
      if (method === "GET" && url.includes("/check-runs")) {
        return jsonResponse({ check_runs: [{ id: 321, name: "PR Truce Gate" }] });
      }
      return jsonResponse({ id: 321 });
    }) as typeof fetch;

    const anonClient = new GitHubClient();
    const prs = await anonClient.fetchRecentPullRequests("acme", "demo", 5);
    expect(prs[0]?.threads[0]?.comments[0]?.authorAssociation).toBe("MEMBER");

    const authedClient = new GitHubClient({ token: "tok" });
    await authedClient.upsertCheckRun("acme", "demo", "sha7", {
      passed: true,
      checkName: "PR Truce Gate",
      title: "Ready",
      summary: "All clear",
    });
    expect(restMethods.some((c) => c.method === "PATCH" && c.url.endsWith("/check-runs/321"))).toBe(true);
  });

  it("reuses existing defer issue by source marker when receipt reply was missed and fails closed on invalid config YAML", async () => {
    // 1. Idempotent /defer when existing issue already contains <!-- pr-truce:defer-source ... -->
    setupActionEnv("pull_request_review_comment", {
      action: "created",
      pull_request: { number: 12 },
      comment: {
        id: 102,
        body: "/defer",
        author_association: "MEMBER",
        user: { login: "bob", type: "User" },
      },
      repository: { full_name: "acme/demo" },
    });

    let postIssuesCalls = 0;
    const repliesPosted: string[] = [];
    let snapshotCalls = 0;

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;

      if (url.endsWith("/graphql")) {
        if (String(body.query).includes("resolveReviewThread")) {
          return jsonResponse({ data: { resolveReviewThread: { thread: { id: "PRRT_12", isResolved: true } } } });
        }
        snapshotCalls += 1;
        const comments =
          snapshotCalls === 1
            ? [
                { id: 101, login: "bob", body: "blocking: add metrics" },
                { id: 102, login: "bob", body: "/defer" },
              ]
            : [
                { id: 101, login: "bob", body: "blocking: add metrics" },
                { id: 102, login: "bob", body: "/defer" },
                {
                  id: 103,
                  login: "github-actions[bot]",
                  isBot: true,
                  body: `${formatDeferReceiptMarker(301, "https://github.com/acme/demo/issues/301")}\nDeferred`,
                },
              ];
        return jsonResponse(makePrGraphQl(comments));
      }

      if (method === "GET" && url.includes("/repos/acme/demo/issues?")) {
        return jsonResponse([
          {
            number: 301,
            html_url: "https://github.com/acme/demo/issues/301",
            body: `Previously created\n${formatDeferSourceMarker(12, "PRRT_12")}`,
            user: { login: "github-actions[bot]", type: "Bot" },
          },
        ]);
      }
      if (method === "POST" && url.endsWith("/issues")) {
        postIssuesCalls += 1;
        return jsonResponse({ number: 999, html_url: "https://github.com/acme/demo/issues/999" });
      }
      if (method === "POST" && url.includes("/replies")) {
        repliesPosted.push(String(body.body));
        return jsonResponse({ id: 902 });
      }
      if (method === "GET" && url.includes("/issues/12/comments")) {
        return jsonResponse([]);
      }
      return jsonResponse({ id: 777 });
    }) as typeof fetch;

    await runAction();
    expect(postIssuesCalls).toBe(0);
    expect(repliesPosted[0]).toContain("issue=#301");

    // 2. Invalid YAML in .github/pr-truce.yml on base branch must fail closed instead of falling back to defaults
    setupActionEnv("issue_comment", {
      action: "created",
      issue: { number: 12, pull_request: {} },
      comment: { id: 500, body: "/truce", user: { login: "alice", type: "User" } },
      repository: { full_name: "acme/demo" },
    });

    globalThis.fetch = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith("/graphql")) {
        return jsonResponse(makePrGraphQl([{ id: 101, login: "bob", body: "blocking: fix" }], "main"));
      }
      if (url.includes("/contents/.github/pr-truce.yml?ref=main")) {
        return jsonResponse({
          type: "file",
          encoding: "base64",
          content: Buffer.from("mode: [\nbad yaml", "utf8").toString("base64"),
        });
      }
      return jsonResponse({});
    }) as typeof fetch;

    await expect(runAction()).rejects.toThrow(/Failed to parse \.github\/pr-truce\.yml on base ref 'main'/);
  });

  it("fails closed on invalid config values and action inputs", async () => {
    const configFetch = (yaml: string) =>
      vi.fn(async (input: string | URL | Request) => {
        const url = String(input);
        if (url.endsWith("/graphql")) {
          return jsonResponse(makePrGraphQl([{ id: 101, login: "bob", body: "blocking: fix" }], "main"));
        }
        if (url.includes("/contents/.github/pr-truce.yml?ref=main")) {
          return jsonResponse({ type: "file", encoding: "base64", content: Buffer.from(yaml, "utf8").toString("base64") });
        }
        return jsonResponse({});
      }) as typeof fetch;
    const event = {
      action: "created",
      issue: { number: 12, pull_request: {} },
      comment: { id: 500, body: "/truce", user: { login: "alice", type: "User" } },
      repository: { full_name: "acme/demo" },
    };

    setupActionEnv("issue_comment", event);
    globalThis.fetch = configFetch("mode: Gate\n");
    await expect(runAction()).rejects.toThrow(/'mode' expects summary \| gate, got 'Gate'/);

    setupActionEnv("issue_comment", event, { INPUT_MODE: "gates" });
    globalThis.fetch = configFetch("max_rounds: 4\n");
    await expect(runAction()).rejects.toThrow(/Invalid action input 'mode'/);

    setupActionEnv("issue_comment", event, { "INPUT_MAX-ROUNDS": "three" });
    globalThis.fetch = configFetch("max_rounds: 4\n");
    await expect(runAction()).rejects.toThrow(/Invalid action input 'max-rounds'/);
  });

  it("trusts /defer receipts from a GitHub App identity named by the bot-login input", async () => {
    // GitHub App installation tokens get 403 on GET /user, so the receipt author must come from bot-login.
    const run = async (extraEnv: Record<string, string>) => {
      setupActionEnv(
        "issue_comment",
        {
          action: "created",
          issue: { number: 12, pull_request: {} },
          comment: { id: 500, body: "/truce", user: { login: "alice", type: "User" } },
          repository: { full_name: "acme/demo" },
        },
        { GITHUB_TOKEN: "", "INPUT_GITHUB-TOKEN": "ghs_app_installation_token", ...extraEnv },
      );
      const writes: string[] = [];
      globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        const url = String(input);
        const method = init?.method ?? "GET";
        if (url.endsWith("/user")) return new Response("Resource not accessible by integration", { status: 403 });
        if (url.endsWith("/graphql")) {
          return jsonResponse(
            makePrGraphQl([
              { id: 101, login: "bob", body: "blocking: add metrics" },
              { id: 102, login: "bob", body: "/defer" },
              {
                id: 103,
                login: "acme-truce",
                isBot: true,
                body: `${formatDeferReceiptMarker(301, "https://github.com/acme/demo/issues/301")}\nDeferred to #301`,
              },
            ]),
          );
        }
        if (url.includes("/contents/")) return new Response("Not Found", { status: 404 });
        if (method === "GET") return jsonResponse([]);
        if (url.includes("/issues") && !url.includes("/comments")) writes.push(`${method} ${url}`);
        if (url.includes("/replies")) writes.push(`${method} ${url}`);
        return jsonResponse({ id: 1, number: 999, html_url: "https://github.com/acme/demo/issues/999" });
      }) as typeof fetch;
      await runAction();
      return writes;
    };

    // Without bot-login the App's own receipt is not trusted, so the /defer is reconciled again.
    expect((await run({})).length).toBeGreaterThan(0);
    // With bot-login the receipt is recognized: no new issue, no duplicate receipt reply.
    expect(await run({ "INPUT_BOT-LOGIN": "acme-truce[bot]" })).toEqual([]);
  });
});
