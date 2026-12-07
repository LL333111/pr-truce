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
import {
  extractSummary,
  formatDeferSourceMarker,
  neutralizePrTruceMarkers,
} from "../core/classifier.js";
import { dashboardContentKey } from "../core/dashboard.js";
import { PR_TRUCE_VERSION } from "../core/version.js";

export interface GitHubClientOptions {
  token?: string;
  apiUrl?: string;
  graphqlUrl?: string;
  timeoutMs?: number;
}

interface GraphQlResponse<T> {
  data?: T;
  errors?: Array<{ message: string; type?: string }>;
}

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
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
            ... on Bot { login }
            ... on Team { slug }
          }
        }
      }
      commits(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          commit {
            oid
            committedDate
            author { user { login } }
          }
        }
      }
      reviews(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          state
          submittedAt
          body
          commit { oid }
          author { __typename login }
        }
      }
      reviewThreads(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          path
          line
          originalLine
          isResolved
          isOutdated
          comments(first: 50) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              databaseId
              body
              createdAt
              url
              authorAssociation
              author { __typename login }
              pullRequestReview { id state }
            }
          }
        }
      }
      comments(first: 100) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          databaseId
          body
          createdAt
          url
          authorAssociation
          author { __typename login }
        }
      }
      timelineItems(first: 100, itemTypes: [HEAD_REF_FORCE_PUSHED_EVENT]) {
        nodes {
          ... on HeadRefForcePushedEvent {
            createdAt
          }
        }
      }
    }
  }
}
`;

const PR_COMMITS_PAGE_QUERY = `
query PrTruceCommitsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      commits(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          commit {
            oid
            committedDate
            author { user { login } }
          }
        }
      }
    }
  }
}
`;

const PR_REVIEWS_PAGE_QUERY = `
query PrTruceReviewsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviews(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          state
          submittedAt
          body
          commit { oid }
          author { __typename login }
        }
      }
    }
  }
}
`;

const PR_THREADS_PAGE_QUERY = `
query PrTruceThreadsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      reviewThreads(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          path
          line
          originalLine
          isResolved
          isOutdated
          comments(first: 50) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              databaseId
              body
              createdAt
              url
              authorAssociation
              author { __typename login }
              pullRequestReview { id state }
            }
          }
        }
      }
    }
  }
}
`;

const THREAD_COMMENTS_PAGE_QUERY = `
query PrTruceThreadCommentsPage($threadId: ID!, $after: String!) {
  node(id: $threadId) {
    ... on PullRequestReviewThread {
      comments(first: 50, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          databaseId
          body
          createdAt
          url
          authorAssociation
          author { __typename login }
          pullRequestReview { id state }
        }
      }
    }
  }
}
`;

const PR_ISSUE_COMMENTS_PAGE_QUERY = `
query PrTruceIssueCommentsPage($owner: String!, $repo: String!, $number: Int!, $after: String!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      comments(first: 100, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          databaseId
          body
          createdAt
          url
          authorAssociation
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
        commits(first: 50) {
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
            commit { oid }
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
                authorAssociation
                author { __typename login }
                pullRequestReview { id state }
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
            authorAssociation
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
function mapThreadComment(cm: any, fallbackDate: string): ThreadComment {
  return {
    id: cm.databaseId ? String(cm.databaseId) : cm.id,
    authorLogin: cm.author?.login ?? "ghost",
    authorIsBot: cm.author?.__typename === "Bot",
    authorAssociation: typeof cm.authorAssociation === "string" ? cm.authorAssociation : undefined,
    body: cm.body ?? "",
    createdAt: cm.createdAt ?? fallbackDate,
    url: cm.url,
    reviewState: cm.pullRequestReview?.state as ReviewState | undefined,
    reviewId: typeof cm.pullRequestReview?.id === "string" ? cm.pullRequestReview.id : undefined,
  };
}

function mapReviewThread(t: any, fallbackDate: string): ReviewThread {
  return {
    id: t.id,
    path: t.path ?? "(unknown)",
    line: t.line ?? t.originalLine ?? null,
    isResolved: Boolean(t.isResolved),
    isOutdated: Boolean(t.isOutdated),
    comments: (t.comments?.nodes ?? []).map((cm: any) => mapThreadComment(cm, fallbackDate)),
  };
}

function mapGraphQlPr(owner: string, repo: string, node: any): PullRequestSnapshot {
  const commits: CommitSnapshot[] = (node.commits?.nodes ?? []).map((c: any) => ({
    sha: c.commit?.oid ?? "",
    committedAt: c.commit?.committedDate ?? node.createdAt,
    pushedAt: c.commit?.pushedDate ?? undefined,
    authorLogin: c.commit?.author?.user?.login ?? undefined,
  }));

  const reviews: ReviewSnapshot[] = (node.reviews?.nodes ?? []).map((r: any) => ({
    id: r.id,
    authorLogin: r.author?.login ?? "ghost",
    authorIsBot: r.author?.__typename === "Bot",
    state: (r.state ?? "COMMENTED") as ReviewState,
    submittedAt: r.submittedAt ?? node.createdAt,
    body: r.body ?? "",
    commitOid: r.commit?.oid ?? undefined,
  }));

  const threads: ReviewThread[] = (node.reviewThreads?.nodes ?? []).map((t: any) =>
    mapReviewThread(t, node.createdAt),
  );

  const issueComments: IssueComment[] = (node.comments?.nodes ?? []).map((cm: any) => ({
    id: cm.databaseId ? String(cm.databaseId) : cm.id,
    authorLogin: cm.author?.login ?? "ghost",
    authorIsBot: cm.author?.__typename === "Bot",
    authorAssociation: typeof cm.authorAssociation === "string" ? cm.authorAssociation : undefined,
    body: cm.body ?? "",
    createdAt: cm.createdAt ?? node.createdAt,
    url: cm.url,
  }));

  const pushEvents: string[] = (node.timelineItems?.nodes ?? [])
    .map((item: any) => item?.createdAt)
    .filter((v: unknown): v is string => typeof v === "string" && v.length > 0);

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
    pushEvents: pushEvents.length > 0 ? pushEvents : undefined,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export class GitHubClient {
  private readonly token?: string;
  private readonly apiUrl: string;
  private readonly graphqlUrl: string;
  private readonly timeoutMs: number;

  constructor(options: GitHubClientOptions = {}) {
    this.token = options.token;
    this.apiUrl = (options.apiUrl ?? process.env.GITHUB_API_URL ?? "https://api.github.com").replace(
      /\/$/,
      "",
    );
    this.graphqlUrl =
      options.graphqlUrl ?? process.env.GITHUB_GRAPHQL_URL ?? `${this.apiUrl}/graphql`;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = {
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": `pr-truce/${PR_TRUCE_VERSION}`,
      "X-GitHub-Api-Version": "2022-11-28",
    };
    if (this.token) {
      h.Authorization = `Bearer ${this.token}`;
    }
    return h;
  }

  async fetchViewerLogin(): Promise<string | undefined> {
    if (!this.token) return undefined;
    try {
      const res = await fetch(`${this.apiUrl}/user`, {
        method: "GET",
        headers: this.headers(),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (!res.ok) return undefined;
      const json = (await res.json()) as { login?: unknown };
      return typeof json.login === "string" && json.login.trim().length > 0
        ? json.login.trim()
        : undefined;
    } catch {
      return undefined;
    }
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
      signal: AbortSignal.timeout(this.timeoutMs),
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
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!res.ok) {
      const text = await res.text();
      throw new Error(`GitHub REST ${method} ${path} failed (${res.status}): ${text.slice(0, 300)}`);
    }

    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  async fetchFileContent(
    owner: string,
    repo: string,
    filePath: string,
    ref?: string,
  ): Promise<string | null> {
    const cleanPath = filePath.replace(/^\/+/, "");
    const encodedPath = cleanPath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const query = ref ? `?ref=${encodeURIComponent(ref)}` : "";
    const res = await fetch(`${this.apiUrl}/repos/${owner}/${repo}/contents/${encodedPath}${query}`, {
      method: "GET",
      headers: this.headers(),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (res.status === 404) return null;
    if (!res.ok) {
      const text = await res.text();
      throw new Error(
        `GitHub REST GET /repos/${owner}/${repo}/contents/${encodedPath} failed (${res.status}): ${text.slice(0, 300)}`,
      );
    }

    const json = (await res.json()) as { content?: string; encoding?: string; type?: string };
    if (json.type && json.type !== "file") return null;
    if (typeof json.content !== "string") return null;
    if (json.encoding === "base64") {
      return Buffer.from(json.content.replace(/\n/g, ""), "base64").toString("utf8");
    }
    return json.content;
  }

  /* eslint-disable @typescript-eslint/no-explicit-any */
  async fetchPullRequestSnapshot(
    owner: string,
    repo: string,
    prNumber: number,
  ): Promise<PullRequestSnapshot> {
    const data = await this.graphql<{
      repository?: { pullRequest?: any };
    }>(PR_SNAPSHOT_QUERY, { owner, repo, number: prNumber });

    const prNode = data.repository?.pullRequest;
    if (!prNode) {
      throw new Error(`Pull request #${prNumber} not found in ${owner}/${repo}`);
    }

    const snapshot = mapGraphQlPr(owner, repo, prNode);
    const truncatedSections = new Set<string>();
    const MAX_PR_PAGES = 10;
    const MAX_THREAD_COMMENT_PAGES = 5;

    // 1. Paginate commits
    let commitsPage: PageInfo | undefined = prNode.commits?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && commitsPage?.hasNextPage && commitsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql<{
          repository?: { pullRequest?: { commits?: { pageInfo: PageInfo; nodes: any[] } } };
        }>(PR_COMMITS_PAGE_QUERY, { owner, repo, number: prNumber, after: commitsPage.endCursor });
        const conn = res.repository?.pullRequest?.commits;
        if (!conn) break;
        for (const c of conn.nodes ?? []) {
          snapshot.commits.push({
            sha: c.commit?.oid ?? "",
            committedAt: c.commit?.committedDate ?? snapshot.createdAt,
            pushedAt: c.commit?.pushedDate ?? undefined,
            authorLogin: c.commit?.author?.user?.login ?? undefined,
          });
        }
        commitsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("commits");
        commitsPage = undefined;
        break;
      }
    }
    if (commitsPage?.hasNextPage) truncatedSections.add("commits");

    // 2. Paginate reviews
    let reviewsPage: PageInfo | undefined = prNode.reviews?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && reviewsPage?.hasNextPage && reviewsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql<{
          repository?: { pullRequest?: { reviews?: { pageInfo: PageInfo; nodes: any[] } } };
        }>(PR_REVIEWS_PAGE_QUERY, { owner, repo, number: prNumber, after: reviewsPage.endCursor });
        const conn = res.repository?.pullRequest?.reviews;
        if (!conn) break;
        for (const r of conn.nodes ?? []) {
          snapshot.reviews.push({
            id: r.id,
            authorLogin: r.author?.login ?? "ghost",
            authorIsBot: r.author?.__typename === "Bot",
            state: (r.state ?? "COMMENTED") as ReviewState,
            submittedAt: r.submittedAt ?? snapshot.createdAt,
            body: r.body ?? "",
            commitOid: r.commit?.oid ?? undefined,
          });
        }
        reviewsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("reviews");
        reviewsPage = undefined;
        break;
      }
    }
    if (reviewsPage?.hasNextPage) truncatedSections.add("reviews");

    // 3. Collect initial thread comment pageInfos & paginate reviewThreads
    const threadCommentPages = new Map<string, PageInfo>();
    for (const rawThread of prNode.reviewThreads?.nodes ?? []) {
      if (rawThread?.id && rawThread.comments?.pageInfo?.hasNextPage) {
        threadCommentPages.set(rawThread.id, rawThread.comments.pageInfo);
      }
    }

    let threadsPage: PageInfo | undefined = prNode.reviewThreads?.pageInfo;
    for (let p = 0; p < MAX_PR_PAGES && threadsPage?.hasNextPage && threadsPage.endCursor; p += 1) {
      try {
        const res = await this.graphql<{
          repository?: { pullRequest?: { reviewThreads?: { pageInfo: PageInfo; nodes: any[] } } };
        }>(PR_THREADS_PAGE_QUERY, { owner, repo, number: prNumber, after: threadsPage.endCursor });
        const conn = res.repository?.pullRequest?.reviewThreads;
        if (!conn) break;
        for (const rawThread of conn.nodes ?? []) {
          snapshot.threads.push(mapReviewThread(rawThread, snapshot.createdAt));
          if (rawThread?.id && rawThread.comments?.pageInfo?.hasNextPage) {
            threadCommentPages.set(rawThread.id, rawThread.comments.pageInfo);
          }
        }
        threadsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("reviewThreads");
        threadsPage = undefined;
        break;
      }
    }
    if (threadsPage?.hasNextPage) truncatedSections.add("reviewThreads");

    // 4. Paginate nested comments for any review thread with > 50 replies
    for (const thread of snapshot.threads) {
      let cPage = threadCommentPages.get(thread.id);
      for (let p = 0; p < MAX_THREAD_COMMENT_PAGES && cPage?.hasNextPage && cPage.endCursor; p += 1) {
        try {
          const res = await this.graphql<{
            node?: { comments?: { pageInfo: PageInfo; nodes: any[] } };
          }>(THREAD_COMMENTS_PAGE_QUERY, { threadId: thread.id, after: cPage.endCursor });
          const conn = res.node?.comments;
          if (!conn) break;
          for (const cm of conn.nodes ?? []) {
            thread.comments.push(mapThreadComment(cm, snapshot.createdAt));
          }
          cPage = conn.pageInfo;
        } catch {
          truncatedSections.add("threadComments");
          cPage = undefined;
          break;
        }
      }
      if (cPage?.hasNextPage) truncatedSections.add("threadComments");
    }

    // 5. Paginate issueComments
    let issueCommentsPage: PageInfo | undefined = prNode.comments?.pageInfo;
    for (
      let p = 0;
      p < MAX_PR_PAGES && issueCommentsPage?.hasNextPage && issueCommentsPage.endCursor;
      p += 1
    ) {
      try {
        const res = await this.graphql<{
          repository?: { pullRequest?: { comments?: { pageInfo: PageInfo; nodes: any[] } } };
        }>(PR_ISSUE_COMMENTS_PAGE_QUERY, {
          owner,
          repo,
          number: prNumber,
          after: issueCommentsPage.endCursor,
        });
        const conn = res.repository?.pullRequest?.comments;
        if (!conn) break;
        for (const cm of conn.nodes ?? []) {
          snapshot.issueComments.push({
            id: cm.databaseId ? String(cm.databaseId) : cm.id,
            authorLogin: cm.author?.login ?? "ghost",
            authorIsBot: cm.author?.__typename === "Bot",
            authorAssociation:
              typeof cm.authorAssociation === "string" ? cm.authorAssociation : undefined,
            body: cm.body ?? "",
            createdAt: cm.createdAt ?? snapshot.createdAt,
            url: cm.url,
          });
        }
        issueCommentsPage = conn.pageInfo;
      } catch {
        truncatedSections.add("issueComments");
        issueCommentsPage = undefined;
        break;
      }
    }
    if (issueCommentsPage?.hasNextPage) truncatedSections.add("issueComments");

    const sections = Array.from(truncatedSections);
    snapshot.fetchedAt = new Date().toISOString();
    snapshot.completeness = {
      complete: sections.length === 0,
      truncatedSections: sections,
    };

    return snapshot;
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */

  /** Open PRs, most recently updated first (for scheduled sweeps). */
  async listOpenPullRequests(
    owner: string,
    repo: string,
    limit = 30,
  ): Promise<Array<{ number: number; updatedAt: string }>> {
    const out: Array<{ number: number; updatedAt: string }> = [];
    for (let page = 1; out.length < limit && page <= 10; page += 1) {
      const items = await this.rest<Array<{ number: number; updated_at: string }>>(
        "GET",
        `/repos/${owner}/${repo}/pulls?state=open&sort=updated&direction=desc&per_page=100&page=${page}`,
      );
      for (const item of items) out.push({ number: item.number, updatedAt: item.updated_at });
      if (items.length < 100) break;
    }
    return out.slice(0, limit);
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
          authorAssociation:
            typeof c.author_association === "string" ? c.author_association : undefined,
          body: c.body ?? "",
          createdAt: c.created_at,
          url: c.html_url,
          reviewState: c.pull_request_review_id
            ? reviewStateById.get(c.pull_request_review_id)
            : undefined,
          reviewId: c.pull_request_review_id ? String(c.pull_request_review_id) : undefined,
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
    options: { actorLogin?: string; skipIfUnchanged?: boolean } = {},
  ): Promise<{ id: number; updated: boolean }> {
    const MAX_COMMENT_PAGES = 15;
    const actorLower = options.actorLogin?.toLowerCase();

    for (let page = 1; page <= MAX_COMMENT_PAGES; page += 1) {
      const comments = await this.rest<
        Array<{ id: number; body?: string; user?: { login?: string; type?: string } }>
      >(
        "GET",
        `/repos/${owner}/${repo}/issues/${prNumber}/comments?per_page=100&page=${page}`,
      );

      const candidates = comments.filter((c) => {
        if (!c.body?.includes(marker)) return false;
        if (!c.user) return true;
        if (c.user.type === "Bot") return true;
        return Boolean(actorLower && c.user.login?.toLowerCase() === actorLower);
      });

      for (const existing of candidates) {
        // Scheduled sweeps leave an up-to-date summary alone (only its timestamp would change).
        if (
          options.skipIfUnchanged &&
          dashboardContentKey(existing.body ?? "") === dashboardContentKey(body)
        ) {
          return { id: existing.id, updated: false };
        }
        try {
          await this.rest("PATCH", `/repos/${owner}/${repo}/issues/comments/${existing.id}`, {
            body,
          });
          return { id: existing.id, updated: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes("(403)") || msg.toLowerCase().includes("resource not accessible")) {
            continue;
          }
          throw err;
        }
      }

      if (comments.length < 100) {
        break;
      }
    }

    const created = await this.rest<{ id: number }>(
      "POST",
      `/repos/${owner}/${repo}/issues/${prNumber}/comments`,
      { body },
    );
    return { id: created.id, updated: false };
  }

  async findExistingDeferIssue(
    owner: string,
    repo: string,
    prNumber: number,
    threadId: string,
    labels: string[] = [],
    options: { actorLogin?: string } = {},
  ): Promise<{ number: number; url: string } | null> {
    // Open issues only: a closed follow-up was finished or dropped on purpose, so a new /defer of the
    // same thread must open a fresh issue rather than point at the closed one.
    const marker = formatDeferSourceMarker(prNumber, threadId);
    const actorLower = options.actorLogin?.toLowerCase();
    const labelParam = labels[0] ? `&labels=${encodeURIComponent(labels[0])}` : "";
    const MAX_ISSUE_PAGES = 5;

    for (let page = 1; page <= MAX_ISSUE_PAGES; page += 1) {
      const issues = await this.rest<unknown>(
        "GET",
        `/repos/${owner}/${repo}/issues?state=open&per_page=100&sort=created&direction=desc&page=${page}${labelParam}`,
      );
      if (!Array.isArray(issues)) {
        break;
      }
      for (const item of issues as Array<{
        number?: unknown;
        html_url?: unknown;
        body?: unknown;
        pull_request?: unknown;
        user?: { login?: string; type?: string } | null;
      }>) {
        if (item.pull_request !== undefined) continue;
        // Only issues PR Truce itself opened count: a bot account (GITHUB_TOKEN / GitHub App) or the
        // token's own user (PAT). A human cannot plant a marker by opening an issue themselves.
        const authorTrusted =
          item.user?.type === "Bot" ||
          Boolean(actorLower && item.user?.login?.toLowerCase() === actorLower);
        if (!authorTrusted) continue;
        // The marker is always the last line PR Truce writes; quoted review text is neutralized.
        if (
          typeof item.body === "string" &&
          item.body.trimEnd().endsWith(marker) &&
          typeof item.number === "number" &&
          typeof item.html_url === "string"
        ) {
          return { number: item.number, url: item.html_url };
        }
      }
      if (issues.length < 100) {
        break;
      }
    }

    return null;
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
    options: { actorLogin?: string } = {},
  ): Promise<{ number: number; url: string; existed: boolean }> {
    // Let lookup failures (rate limit, 5xx) propagate: the caller keeps the thread blocking and
    // posts a retry hint, which is safer than risking a duplicate issue.
    const existing = await this.findExistingDeferIssue(
      owner,
      repo,
      prNumber,
      thread.id,
      labels,
      options,
    );
    if (existing) {
      return { number: existing.number, url: existing.url, existed: true };
    }

    const root = thread.comments[0];
    const loc = thread.line ? `${thread.path}:${thread.line}` : thread.path;
    const title =
      customTitle && customTitle.trim().length > 0
        ? customTitle.trim()
        : `Follow-up from PR #${prNumber}: ${extractSummary(root?.body ?? loc, 72)}`;

    const bodyLines: Array<string | null> = [
      `Deferred from [${owner}/${repo}#${prNumber}](${prUrl}) by @${requestedBy} via \`/defer\`.`,
      "",
      `- **File:** \`${loc}\``,
      root?.url ? `- **Original thread:** [View review comment](${root.url})` : null,
      root ? `- **Raised by:** @${root.authorLogin}` : null,
      "",
      "### Original Review Comment",
      "",
      ...neutralizePrTruceMarkers(root?.body ?? "(no content)")
        .split(/\r?\n/)
        .map((line) => `> ${line}`),
      "",
      "---",
      "_Created automatically by **PR Truce** to keep PR reviews converging._",
      formatDeferSourceMarker(prNumber, thread.id),
    ];
    const bodyText = bodyLines.filter((l): l is string => l !== null).join("\n");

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
        body: bodyText,
        labels,
      },
    );

    return { number: issue.number, url: issue.html_url, existed: false };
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
