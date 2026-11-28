# pr-truce

Cap pull request reviews at 3 rounds. A zero-server GitHub Action and read-only audit CLI for teams stuck in multi-round review ping-pong (human or AI).

[![CI](https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI)](https://github.com/LL333111/pr-truce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&label=release)](https://github.com/LL333111/pr-truce/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-gray?style=flat-square)](./LICENSE)

[Quick start](#quick-start) · [How it works](#how-it-works) · [Playground](https://ll333111.github.io/pr-truce/) · [Configuration](#configuration) · [Tradeoffs](#tradeoffs) · [中文](./README.zh-CN.md)

## Why

A pull request we worked on grew across 18 review rounds, 34 commits, and 70 files before we finally closed it unmerged to restart with agreed scope and review criteria. The reviews weren't petty nitpicks—they were thorough `[P1]` verification checks—but because scope kept expanding mid-PR without a locked Round-1 contract, a fast way to split follow-ups, or an early circuit breaker, every push triggered another full review cycle. Add open style nits and AI review bots that re-comment on every push, and PRs easily stall.

`pr-truce` replaces informal review norms with a small state machine running inside GitHub Actions: blocking-only merge gates, a locked Round-1 checklist, one-reply `/defer` to GitHub Issues, and a 3-round circuit breaker.

## Quick start

### 1. Audit your repo first (read-only, no install)

See how many review rounds your recent PRs actually take, and why they loop:

```bash
npx pr-truce audit owner/repo --limit 50
```

Sample output:

```text
pr-truce audit  org/service · 50 PRs · threshold >3 rounds
────────────────────────────────────────────────────────────────────────

Summary
  Avg rounds / PR   : 2.1   (P50: 2 · P90: 5 · Max: 18)
  Ping-pong PRs     : 10/50 (20%) exceeded 3 rounds
  Avg PR lifetime   : 1.4 days   (168 review threads)

Root-Cause Breakdown
  Round 2+ new threads  █████████░░░░░░░░░░░   44.0%
  Non-blocking / nits   ███░░░░░░░░░░░░░░░░░   14.9%
  4+ reply threads      █░░░░░░░░░░░░░░░░░░░    3.0%
  AI bot threads        ░░░░░░░░░░░░░░░░░░░░    0.0%

Longest Review Loops (Top 3)
  #105   18 rounds    1.8d   65 comments  feat(billing): batch retry worker for webh...
  #86     6 rounds    1.2d   24 comments  fix(export): stream large CSV downloads...
  #83     6 rounds    1.5d   24 comments  refactor(auth): unify tenant token checks...
```

You can also export Markdown (`--format markdown`) or a static SVG card (`--format svg --out audit.svg`), or run an offline demo with `npx pr-truce demo`.

### 2. Add the GitHub Action

Run inside your repository root to generate `.github/workflows/pr-truce.yml` and `.github/pr-truce.yml`:

```bash
npx pr-truce init
```

Then in **Settings → Branches → Branch protection rules**, require the **`PR Truce Gate`** status check instead of GitHub's all-or-nothing *"Require conversation resolution before merging"*.

<details>
<summary>Or add <code>.github/workflows/pr-truce.yml</code> manually</summary>

```yaml
name: PR Truce

on:
  pull_request:
    types: [opened, reopened, synchronize, ready_for_review, converted_to_draft]
  pull_request_review:
    types: [submitted, edited, dismissed]
  pull_request_review_comment:
    types: [created, edited]
  issue_comment:
    types: [created]

permissions:
  contents: read
  pull-requests: write
  issues: write
  checks: write

concurrency:
  group: pr-truce-${{ github.event.pull_request.number || github.event.issue.number }}
  cancel-in-progress: true

jobs:
  truce:
    if: github.event_name != 'issue_comment' || github.event.issue.pull_request != null
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: LL333111/pr-truce@v0.1.0
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

</details>

## How it works

On every PR update or review comment, `pr-truce` evaluates the full PR timeline (see [docs/CONVERGENCE_MODEL.md](./docs/CONVERGENCE_MODEL.md)) and updates a single sticky comment plus the `PR Truce Gate` check run:

- **Blocking-only gate:** Classifies comments using Conventional Comments (`blocking:`, `issue:`, `bug:`, `security:`, `[P0]`/`[P1]` vs. `nit:`, `suggestion:`, `question:`, `[P2]`/`[P3]`) and review state (`CHANGES_REQUESTED` vs. `COMMENTED`). The gate passes as soon as unresolved blocking items hit zero, even if nit threads stay open.
- **Round-1 contract and scope creep warning:** Locks Round 1 blocking items into a checklist and flags new Round 2+ comments opened on files untouched since Round 1.
- **One-reply `/defer`:** Replying `/defer` on a thread creates a linked follow-up GitHub Issue (with file path, line number, and permalink) and removes the thread from the blocking gate.
- **3-round circuit breaker:** Past `max_rounds` (default `3`) or 4+ replies on one thread, applies the `needs-sync` label and prompts both sides to switch to a 5-minute call or push a direct commit.
- **AI bot noise cap:** Downgrades stylistic nits and caps new non-critical comments from known AI reviewers (CodeRabbit, Cursor Bugbot, Copilot, Codex, Claude, Greptile, Qodo) after Round 2.

What the sticky PR comment looks like:

```markdown
### PR Truce · Round 1/3 · 1 blocking left

**Waiting on author:** `@alice` — _1 unresolved blocking item(s)_
**Gate (`PR Truce Gate`):** 1 blocking item(s) left · Round 1

#### Round 1 contract (1/2)
- [x] `blocking` Guard empty webhook secret — `src/webhooks/retry.ts:19`
- [ ] `blocking` Split retry worker to async queue — `src/webhooks/retry.ts:48`

> Non-blocking / nits (2) — ignored by gate
```

You can test all state transitions locally by opening [`docs/index.html`](./docs/index.html) or visiting the [interactive playground](https://ll333111.github.io/pr-truce/).

## Commands

| Command | Where | Effect |
| :--- | :--- | :--- |
| `/defer [title]` | Review thread reply | Opens a linked follow-up Issue (`pr-truce:deferred`) and clears thread from gate |
| `/non-blocking` | Review thread reply | Downgrades thread to non-blocking |
| `/blocking` | Review thread reply | Upgrades thread to mandatory blocking |
| `/sync-resolved [note]` | PR comment | Logs sync decision and clears the circuit breaker |
| `/truce` | PR comment | Re-evaluates and refreshes the status comment |

## Distilling review rules

Mine recurring feedback from past PRs into a team rules file (deterministic keyword clustering, no LLM API key required):

```bash
npx pr-truce distill owner/repo --limit 50 --out REVIEW.md
npx pr-truce distill owner/repo --target claude-md --out CLAUDE.md
npx pr-truce distill owner/repo --target cursor-rules --out .cursor/rules/pr-truce.mdc
```

## Configuration

`.github/pr-truce.yml` is optional; built-in defaults work out of the box.

<details>
<summary>Default <code>.github/pr-truce.yml</code></summary>

```yaml
max_rounds: 3
max_thread_replies: 4
lock_contract_round: 1

classification:
  unlabeled_mode: review_state   # review_state | blocking | non_blocking
  blocking_prefixes: [blocking, blocker, issue, bug, security, important, critical, must, p0, p1]
  non_blocking_prefixes: [nit, nitpick, suggestion, thought, praise, question, chore, optional, fyi, minor, p2, p3]

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2

defer:
  enabled: true
  issue_labels: ["pr-truce:deferred", "follow-up"]
  resolve_thread: true

circuit_breaker:
  label: "needs-sync"
  escalate_to: []

gate:
  check_name: "PR Truce Gate"
  fail_on_circuit_breaker: false

dashboard:
  show_footer: true
```

</details>

## Security

- Runs strictly inside your GitHub Actions runner or local shell. Code and review comments never leave GitHub.
- No external backend, no telemetry, no mandatory LLM keys.
- Required workflow permissions: `contents: read` (read config), `pull-requests: write` (update sticky comment and `needs-sync` label), `issues: write` (`/defer` follow-up issues), `checks: write` (`PR Truce Gate` check run).
- Note on thread auto-resolve: GitHub's default `GITHUB_TOKEN` cannot call GraphQL `resolveReviewThread`. With `GITHUB_TOKEN`, `/defer` still creates the issue, posts the link, and turns `PR Truce Gate` green; pass a fine-grained PAT or GitHub App token only if you also want threads collapsed automatically.

## Tradeoffs

- **If you already use Graphite, Reviewable, or Gerrit**, you probably don't need `pr-truce`. Those tools have richer UIs and stacked-diff support; `pr-truce` is for teams sticking with standard GitHub PRs who want a lightweight check without paying for SaaS.
- **Vs. GitHub native "Require conversation resolution"**: GitHub's built-in rule treats a typo nit the same as a security bug. `pr-truce` only gates on blocking threads.
- **Vs. Danger JS**: Danger JS is great for custom per-repo CI scripts, but does not track push/review rounds, Round-1 contracts, `/defer` issue creation, or circuit breakers out of the box.
- **Heuristic classification**: Unlabeled comments rely on review state (`CHANGES_REQUESTED` vs. `COMMENTED`). Prefixing comments with `blocking:` or `nit:` (or using `/blocking` and `/non-blocking`) gives deterministic results.

## Development

```bash
npm install
npm run check   # tsc --noEmit, vitest, esbuild bundles
npm run demo    # offline audit + dashboard + distill preview
```

See [CONTRIBUTING.md](./CONTRIBUTING.md). Licensed under [MIT](./LICENSE).
