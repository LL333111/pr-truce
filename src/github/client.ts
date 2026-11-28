import type {
  CommitSnapshot,
  GateVerdict,
  IssueComment,
  PullRequestSnapshot,
  ReviewSnapshot,
  ReviewState,
  ReviewThread,
  ThreadComment,
} from "../core/types.js";
import { extractSummary } from "../core/classifier.js";

export interface GitHubClientOptions {
  token?: string;
  apiUrl?: string;
  graphqlUrl?: string;
}

interface GraphQlResponse<T> {
  data?: T;
  errors?: Array<{ message: string; type?: string }>;
}

const PR_SNAPSHOT_QUERY = `
query PrTruceSnapshot($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      number
      title
      url
      state
      isDraft
      createdAt
      closedAt
      mergedAt
      headRefOid
      baseRefName
      headRefName
      additions
      deletions
      changedFiles
      author { login }
      labels(first: 50) { nodes { name } }
      reviewRequests(first: 20) {
        nodes {
          requestedReviewer {
            ... on User { login }
            ... on Team { slug }
          }
        }
      }
      commits(last: 100) {
        nodes {
          commit {
            oid
            committedDate
            author { user { login } }
          }
        }
      }
      reviews(first: 100) {
        nodes {
          id
          state
          submittedAt
          body
          author { __typename login }
        }
      }
      reviewThreads(first: 100) {
        nodes {
          id
          path
          line
          originalLine
          isResolved
          isOutdated
          comments(first: 50) {
            nodes {
              id
              databaseId
              body
              createdAt
              url
              author { __typename login }
              pullRequestReview { state }
            }
          }
        }
      }
      comments(last: 100) {
        nodes {
          id
          databaseId
          body
          createdAt
          url
          author { __typename login }
        }
      }
    }
  }
}
`;

const RECENT_PRS_QUERY = `
query PrTruceRecentPrs($owner: String!, $repo: String!, $first: Int!, $after: String) {
  repository(owner: $owner, name: $repo) {
    pullRequests(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        url
        state
        isDraft
        createdAt
        closedAt
        mergedAt
        headRefOid
        author { login }
        labels(first: 20) { nodes { name } }
        commits(last: 50) {
          nodes {
            commit {
              oid
              committedDate
              author { user { login } }
            }
          }
        }
        reviews(first: 50) {
          nodes {
            id
            state
            submittedAt
            body
            author { __typename login }
          }
        }
        reviewThreads(first: 50) {
          nodes {
            id
            path
            line
            originalLine
            isResolved
            isOutdated
            comments(first: 30) {
              nodes {
                id
                body
                createdAt
                url
                author { __typename login }
                pullRequestReview { state }
              }
            }
          }
        }
        comments(last: 30) {
          nodes {
            id
            body
            createdAt
            url
            author { __typename login }
          }
        }
      }
    }
  }
}
`;

const RESOLVE_THREAD_MUTATION = `
mutation ResolveThread($threadId: ID!) {
  resolveReviewThread(input: { threadId: $threadId }) {
    thread { id isResolved }
  }
}
`;

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapGraphQlPr(owner: string, repo: string, node: any): PullRequestSnapshot {
  const commits: CommitSnapshot[] = (node.commits?.nodes ?? []).map((c: any) => ({
    sha: c.commit?.oid ?? "",
    committedAt: c.commit?.committedDate ?? node.createdAt,
    authorLogin: c.commit?.author?.user?.login ?? undefined,
  }));

  const reviews: ReviewSnapshot[] = (node.reviews?.nodes ?? []).map((r: any) => ({
    id: r.id,
    authorLogin: r.author?.login ?? "ghost",
    authorIsBot: r.author?.__typename === "Bot",
    state: (r.state ?? "COMMENTED") as ReviewState,
    submittedAt: r.submittedAt ?? node.createdAt,
    body: r.body ?? "",
  }));

  const threads: ReviewThread[] = (node.reviewThreads?.nodes ?? []).map((t: any) => ({
    id: t.id,
    path: t.path ?? "(unknown)",
    line: t.line ?? t.originalLine ?? null,
    isResolved: Boolean(t.isResolved),
    isOutdated: Boolean(t.isOutdated),
    comments: (t.comments?.nodes ?? []).map((cm: any): ThreadComment => ({
      id: cm.databaseId ? String(cm.databaseId) : cm.id,
      authorLogin: cm.author?.login ?? "ghost",
      authorIsBot: cm.author?.__typename === "Bot",
      body: cm.body ?? "",
      createdAt: cm.createdAt ?? node.createdAt,
      url: cm.url,
      reviewState: cm.pullRequestReview?.state as ReviewState | undefined,
    })),
  }));

  const issueComments: IssueComment[] = (node.comments?.nodes ?? []).map((cm: any) => ({
    id: cm.databaseId ? String(cm.databaseId) : cm.id,
    authorLogin: cm.author?.login ?? "ghost",
    authorIsBot: cm.author?.__typename === "Bot",
    body: cm.body ?? "",
    createdAt: cm.createdAt ?? node.createdAt,
    url: cm.url,
  }));

  const requestedReviewers: string[] = (node.reviewRequests?.nodes ?? [])
    .map((rr: any) => rr.requestedReviewer?.login ?? rr.requestedReviewer?.slug)
    .filter((v: unknown): v is string => typeof v === "string" && v.length > 0);

  return {
    owner,
    repo,
    number: node.number,
    title: node.title ?? "",
    url: node.url ?? `https://github.com/${owner}/${repo}/pull/${node.number}`,
    authorLogin: node.author?.login ?? "ghost",
    state: node.state ?? "OPEN",
    isDraft: Boolean(node.isDraft),
    createdAt: node.createdAt,
    closedAt: node.closedAt ?? null,
    mergedAt: node.mergedAt ?? null,
    headSha: node.headRefOid ?? "",
    baseRef: node.baseRefName,
    headRef: node.headRefName,
    additions: node.additions,
    deletions: node.deletions,
    changedFiles: node.changedFiles,
    labels: (node.labels?.nodes ?? []).map((l: any) => l.name),
    requestedReviewers,
    commits,
    reviews,
    threads,
    issueComments,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class GitHubClient {
  private readonly token?: string;
  private readonly apiUrl: string;
  private readonly graphqlUrl: string;

  constructor(options: GitHubClientOptions = {}) {
    this.token = options.token;
    this.apiUrl = (options.apiUrl ?? process.env.GITHUB_API_URL ?? "https://api.github.com").replace(
      /\/$/,
      "",
    );
    this.graphqlUrl =
      options.graphqlUrl ?? process.env.GITHUB_GRAPHQL_URL ?? `${this.apiUrl}/graphql`;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "pr-truce/0.1.0",
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (this.token) {
      h.Authorization = `Bearer ${this.token}`;
    }
    return h;
  }

  async graphql<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    if (!this.token) {
      throw new Error(
        "GitHub GraphQL API requires a token. Set GITHUB_TOKEN or GH_TOKEN (or authenticate with `gh auth login`).",
      );
    }
    const res = await fetch(this.graphqlUrl, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ query, variables }),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub GraphQL error (${res.status}): ${text.slice(0, 300)}`);
    }

    const json = (await res.json()) as GraphQlResponse<T>;
    if (json.errors && json.errors.length > 0) {
      throw new Error(`GitHub GraphQL errors: ${json.errors.map((e) => e.message).join("; ")}`);
    }
    if (!json.data) {
      throw new Error("GitHub GraphQL returned empty data.");
    }
    return json.data;
  }

  async rest<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(`${this.apiUrl}${path}`, {
      method,
      headers: this.headers(),
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub REST ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async fetchPullRequestSnapshot(
    owner: string,
    repo: string,
    prNumber: number,
  ): Promise<PullRequestSnapshot> {
    const data = await this.graphql<{
      repository?: { pullRequest?: unknown };
    }>(PR_SNAPSHOT_QUERY, { owner, repo, number: prNumber });

    const pr = data.repository?.pullRequest;
    if (!pr) {
      throw new Error(`Pull request #${prNumber} not found in ${owner}/${repo}`);
    }
    return mapGraphQlPr(owner, repo, pr);
  }

  async fetchRecentPullRequests(
    owner: string,
    repo: string,
    limit = 30,
  ): Promise<PullRequestSnapshot[]> {
    // Use GraphQL when authenticated (fast, rich thread resolution state)
    if (this.token) {
      const results: PullRequestSnapshot[] = [];
      let cursor: string | null = null;

      while (results.length < limit) {
        const batchSize = Math.min(20, limit - results.length);
        const data: {
          repository?: {
            pullRequests?: {
              pageInfo: { hasNextPage: boolean; endCursor: string | null };
              nodes: unknown[];
            };
          };
        } = await this.graphql(RECENT_PRS_QUERY, {
          owner,
          repo,
          first: batchSize,
          after: cursor,
        });

        const conn = data.repository?.pullRequests;
        if (!conn || conn.nodes.length === 0) break;

        for (const node of conn.nodes) {
          results.push(mapGraphQlPr(owner, repo, node));
        }

        if (!conn.pageInfo.hasNextPage || !conn.pageInfo.endCursor) break;
        cursor = conn.pageInfo.endCursor;
      }

      return results;
    }

    // Fallback to public unauthenticated REST API (great for quick zero-auth CLI demos)
    return this.fetchRecentPullRequestsRest(owner, repo, Math.min(limit, 15));
  }

  /* eslint-disable @typescript-eslint/no-explicit-any */
  private async fetchRecentPullRequestsRest(
    owner: string,
    repo: string,
    limit: number,
  ): Promise<PullRequestSnapshot[]> {
    const list = await this.rest<any[]>(
      "GET",
      `/repos/${owner}/${repo}/pulls?state=all&sort=updated&direction=desc&per_page=${limit}`,
    );

    const snapshots: PullRequestSnapshot[] = [];
    for (const item of list) {
      const [commitsRaw, reviewsRaw, commentsRaw] = await Promise.all([
        this.rest<any[]>("GET", `/repos/${owner}/${repo}/pulls/${item.number}/commits?per_page=50`),
        this.rest<any[]>("GET", `/repos/${owner}/${repo}/pulls/${item.number}/reviews?per_page=50`),
        this.rest<any[]>(
          "GET",
          `/repos/${owner}/${repo}/pulls/${item.number}/comments?per_page=100`,
        ),
      ]);

      // Group REST review comments into threads by in_reply_to_id
      const threadMap = new Map<number, ReviewThread>();
      const reviewStateById = new Map<number, ReviewState>();
      for (const r of reviewsRaw) {
        reviewStateById.set(r.id, (r.state ?? "COMMENTED") as ReviewState);
      }

      for (const c of commentsRaw) {
        const rootId = c.in_reply_to_id ?? c.id;
        let thread = threadMap.get(rootId);
        if (!thread) {
          thread = {
            id: String(rootId),
            path: c.path ?? "(unknown)",
            line: c.line ?? c.original_line ?? null,
            isResolved: Boolean(item.merged_at || item.state === "closed"),
            comments: [],
          };
          threadMap.set(rootId, thread);
        }
        thread.comments.push({
          id: String(c.id),
          authorLogin: c.user?.login ?? "ghost",
          authorIsBot: c.user?.type === "Bot",
          body: c.body ?? "",
          createdAt: c.created_at,
          url: c.html_url,
          reviewState: c.pull_request_review_id
            ? reviewStateById.get(c.pull_request_review_id)
            : undefined,
        });
      }

      snapshots.push({
        owner,
        repo,
        number: item.number,
        title: item.title ?? "",
        url: item.html_url,
        authorLogin: item.user?.login ?? "ghost",
        state: item.merged_at ? "MERGED" : item.state === "closed" ? "CLOSED" : "OPEN",
        isDraft: Boolean(item.draft),
        createdAt: item.created_at,
        closedAt: item.closed_at,
        mergedAt: item.merged_at,
        headSha: item.head?.sha ?? "",
        labels: (item.labels ?? []).map((l: any) => l.name),
        requestedReviewers: (item.requested_reviewers ?? []).map((r: any) => r.login),
        commits: commitsRaw.map((c: any) => ({
          sha: c.sha,
          committedAt: c.commit?.committer?.date ?? c.commit?.author?.date ?? item.created_at,
          authorLogin: c.author?.login,
        })),
        reviews: reviewsRaw.map((r: any) => ({
          id: String(r.id),
          authorLogin: r.user?.login ?? "ghost",
          authorIsBot: r.user?.type === "Bot",
          state: (r.state ?? "COMMENTED") as ReviewState,
          submittedAt: r.submitted_at ?? item.created_at,
          body: r.body ?? "",
        })),
        threads: Array.from(threadMap.values()),
        issueComments: [],
      });
    }

    return snapshots;
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */

  async upsertStickyDashboard(
    owner: string,
    repo: string,
    prNumber: number,
    body: string,
    marker: string,
  ): Promise<{ id: number; updated: boolean }> {
    const comments = await this.rest<Array<{ id: number; body?: string }>>(
      "GET",
      `/repos/${owner}/${repo}/issues/${prNumber}/comments?per_page=100`,
    );

    const existing = comments.find((c) => c.body?.includes(marker));
    if (existing) {
      await this.rest("PATCH", `/repos/${owner}/${repo}/issues/comments/${existing.id}`, {
        body,
      });
      return { id: existing.id, updated: true };
    }

    const created = await this.rest<{ id: number }>(
      "POST",
      `/repos/${owner}/${repo}/issues/${prNumber}/comments`,
      { body },
    );
    return { id: created.id, updated: false };
  }

  async createDeferIssue(
    owner: string,
    repo: string,
    prNumber: number,
    prUrl: string,
    thread: ReviewThread,
    requestedBy: string,
    customTitle?: string,
    labels: string[] = [],
  ): Promise<{ number: number; url: string }> {
    const root = thread.comments[0];
    const loc = thread.line ? `${thread.path}:${thread.line}` : thread.path;
    const title =
      customTitle && customTitle.trim().length > 0
        ? customTitle.trim()
        : `Follow-up from PR #${prNumber}: ${extractSummary(root?.body ?? loc, 72)}`;

    const bodyLines = [
      `Deferred from [${owner}/${repo}#${prNumber}](${prUrl}) by @${requestedBy} via \`/defer\`.`,
      "",
      `- **File:** \`${loc}\``,
      root?.url ? `- **Original thread:** [View review comment](${root.url})` : "",
      root ? `- **Raised by:** @${root.authorLogin}` : "",
      "",
      "### Original Review Comment",
      "",
      ...(root?.body ?? "(no content)")
        .split(/\r?\n/)
        .map((line) => `> ${line}`),
      "",
      "---",
      "_Created automatically by **PR Truce** to keep PR reviews converging._",
    ].filter((l) => l !== "");

    // Ensure labels exist without failing issue creation if permissions are tight
    for (const label of labels) {
      await this.ensureLabel(owner, repo, label, "0e8a16", "Deferred follow-up from PR Truce").catch(
        () => undefined,
      );
    }

    const issue = await this.rest<{ number: number; html_url: string }>(
      "POST",
      `/repos/${owner}/${repo}/issues`,
      {
        title,
        body: bodyLines.join("\n"),
        labels,
      },
    );

    return { number: issue.number, url: issue.html_url };
  }

  async replyToReviewComment(
    owner: string,
    repo: string,
    prNumber: number,
    commentId: number,
    body: string,
  ): Promise<void> {
    await this.rest(
      "POST",
      `/repos/${owner}/${repo}/pulls/${prNumber}/comments/${commentId}/replies`,
      { body },
    );
  }

  async resolveReviewThread(threadNodeId: string): Promise<void> {
    await this.graphql(RESOLVE_THREAD_MUTATION, { threadId: threadNodeId });
  }

  async ensureLabel(
    owner: string,
    repo: string,
    name: string,
    color: string,
    description: string,
  ): Promise<void> {
    try {
      await this.rest("GET", `/repos/${owner}/${repo}/labels/${encodeURIComponent(name)}`);
    } catch {
      await this.rest("POST", `/repos/${owner}/${repo}/labels`, {
        name,
        color,
        description,
      });
    }
  }

  async syncLabel(
    owner: string,
    repo: string,
    prNumber: number,
    labelName: string,
    shouldExist: boolean,
    currentLabels: string[],
  ): Promise<void> {
    const hasLabel = currentLabels.some((l) => l.toLowerCase() === labelName.toLowerCase());
    if (shouldExist && !hasLabel) {
      await this.ensureLabel(
        owner,
        repo,
        labelName,
        "d93f0b",
        "PR review circuit breaker tripped — switch to synchronous alignment",
      ).catch(() => undefined);
      await this.rest("POST", `/repos/${owner}/${repo}/issues/${prNumber}/labels`, {
        labels: [labelName],
      });
    } else if (!shouldExist && hasLabel) {
      await this.rest(
        "DELETE",
        `/repos/${owner}/${repo}/issues/${prNumber}/labels/${encodeURIComponent(labelName)}`,
      ).catch(() => undefined);
    }
  }

  async upsertCheckRun(
    owner: string,
    repo: string,
    headSha: string,
    gate: GateVerdict,
  ): Promise<void> {
    if (!headSha) return;

    const payload = {
      name: gate.checkName,
      head_sha: headSha,
      status: "completed",
      conclusion: gate.passed ? "success" : "action_required",
      output: {
        title: gate.title,
        summary: gate.summary,
      },
    };

    // Update existing PR Truce Check Run in-place so the Checks tab stays clean (1 check per commit)
    try {
      const existing = await this.rest<{
        check_runs?: Array<{ id: number; name: string }>;
      }>(
        "GET",
        `/repos/${owner}/${repo}/commits/${headSha}/check-runs?check_name=${encodeURIComponent(gate.checkName)}&per_page=10`,
      );
      const match = existing.check_runs?.find((cr) => cr.name === gate.checkName);
      if (match) {
        await this.rest("PATCH", `/repos/${owner}/${repo}/check-runs/${match.id}`, {
          status: payload.status,
          conclusion: payload.conclusion,
          output: payload.output,
        });
        return;
      }
    } catch {
      // Fall back to POST if listing check runs isn't permitted
    }

    await this.rest("POST", `/repos/${owner}/${repo}/check-runs`, payload);
  }
}
