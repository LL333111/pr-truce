# pr-truce

Turn AI and human review comments into one **Must fix** list. A zero-server GitHub Action that reads each AI reviewer's own severity rating, folds the nits and unrated suggestions out of the way, and keeps PRs from looping through review round after review round.

[![CI](https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI)](https://github.com/LL333111/pr-truce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&label=release)](https://github.com/LL333111/pr-truce/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-gray?style=flat-square)](./LICENSE)

[Quick start](#quick-start) · [How it works](#how-it-works) · [Playground](https://ll333111.github.io/pr-truce/) · [Configuration](#configuration) · [Tradeoffs](#tradeoffs) · [中文](./README.zh-CN.md)

## Why

AI review bots now comment on every push. CodeRabbit, Gemini Code Assist, Copilot and Cursor each mark severity differently, or not at all, so a race condition sits in the same list as a rename suggestion, and nobody can tell at a glance what actually has to change before merge. Every push brings a fresh batch, and the PR goes another round.

We hit the human side of this too: one pull request grew across 18 review rounds, 34 commits and 70 files before we closed it unmerged and restarted. The reviews were careful `[P1]` checks, but with no agreed list of what blocked the merge and no quick way to split follow-ups out, every push started another full review cycle.

`pr-truce` keeps one sticky comment on each PR that answers "what must change before merge?":

- **Must fix:** human blocking comments, `CHANGES_REQUESTED` reviews, and AI comments the bot itself rated Critical/Major/high.
- **Needs confirmation:** unlabeled human comments, so a real bug is never silently hidden.
- **Folded away:** nits, AI Minor/Trivial/low comments, and AI comments with no rating at all (most Copilot comments).
- **`/defer`:** one reply turns a thread into a linked follow-up issue.
- **Optional circuit breaker:** flag PRs that pass 3 review rounds.

On 1,107 real inline comments from 89 public repositories (December 2026), the classification matched the bot's own rating on all 400 CodeRabbit and all 400 Gemini comments.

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
  Opened after Round 1  █████████░░░░░░░░░░░   44.0%
  Non-blocking / nits   ███░░░░░░░░░░░░░░░░░   14.9%
  4+ reply threads      █░░░░░░░░░░░░░░░░░░░    3.0%
  AI bot threads        ░░░░░░░░░░░░░░░░░░░░    0.0%

Longest Review Loops (Top 3)
  #105   18 rounds    1.8d   65 comments  feat(billing): batch retry worker for webh...
  #86     6 rounds    1.2d   24 comments  fix(export): stream large CSV downloads...
  #83     6 rounds    1.5d   24 comments  refactor(auth): unify tenant token checks...
```

You can also export Markdown (`--format markdown`) or a static SVG card (`--format svg --out audit.svg`), or run an offline demo with `npx pr-truce demo`.

### 2. Add the GitHub Action (summary-only first, 10-minute setup)

Run inside your repository root to generate `.github/workflows/pr-truce.yml` and `.github/pr-truce.yml`:

```bash
npx pr-truce init
```

By default, `pr-truce` starts in **`mode: summary`** with minimal permissions (`contents: read` and `pull-requests: write`): it only maintains a single sticky review summary comment and does **not** add labels or block merges.

Commit and push the generated files, then comment `/truce` on any open PR to see your first summary right away.

When your team is ready to expand:
- **Enable `/defer` issue creation**: uncomment `issues: write` in `.github/workflows/pr-truce.yml` (or run `npx pr-truce init --defer`).
- **Enforce the merge check**: set `mode: gate` in `.github/pr-truce.yml`, uncomment `checks: write` (or run `npx pr-truce init --mode gate`), and require **`PR Truce Gate`** in **Settings → Branches → Branch protection rules**.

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
  # issues: write   # Uncomment to enable /defer issue creation
  # checks: write   # Uncomment when switching mode to 'gate'

concurrency:
  group: pr-truce-${{ github.event.pull_request.number || github.event.issue.number }}
  cancel-in-progress: false

jobs:
  truce:
    if: github.event_name != 'issue_comment' || github.event.issue.pull_request != null
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: LL333111/pr-truce@v0.3.0
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

</details>

## How it works

On every PR update or review comment, `pr-truce` evaluates the full PR timeline (see [docs/CONVERGENCE_MODEL.md](./docs/CONVERGENCE_MODEL.md)) and updates a single sticky summary comment (plus `PR Truce Gate` when `mode: gate` is enabled):

- **Three-tier honest classification:** Separates explicit **Must fix** items (`blocking:`, `bug:`, `security:`, `[P0]`/`[P1]`, `CHANGES_REQUESTED`, AI critical issues) from **Needs confirmation** (unlabeled human `COMMENTED` threads so real bugs are never silently hidden) and collapsible **Non-blocking / nits** (`nit:`, `suggestion:`, AI nits).
- **Verified `/defer`:** When an authorized reviewer or maintainer replies `/defer` on a thread, `pr-truce` creates a linked follow-up GitHub Issue and marks the thread deferred only after the Issue is created. Retrying `/defer` is idempotent and never creates duplicate issues.
- **AI bot noise cap:** Reads each AI reviewer's own severity rating (CodeRabbit Critical/Major/Minor/Trivial, Gemini high/medium/low, `[P1]`/`[P2]` tags), downgrades stylistic nits, and caps new non-critical comments from known AI reviewers (CodeRabbit, Cursor Bugbot, Copilot, Gemini Code Assist, Codex, Claude, Greptile, Qodo) after Round 2. Bot comments rated medium (about two thirds of Gemini's) or with no rating at all (most Copilot comments) go to a collapsed **AI suggestions — medium / unrated** section that never blocks; a maintainer can reply `/blocking` to promote one, or set `ai_bot_policy.medium` / `ai_bot_policy.unrated` to `needs_triage` to confirm each by hand.
- **Solo repos with an AI reviewer:** When no human reviewer is requested and only the author and AI bots take part, the AI reviews count as the review rounds, the author owns every next step, and the comment says **Ready to merge** once nothing blocking is left — it never waits on a reviewer who doesn't exist.
- **Teams that approve instead of resolving:** A reviewer's open threads count as settled once that same reviewer approves after their last comment in them (a `blocking:` comment posted *with* the approval stays open). One approval is enough for **Ready to merge** by default; requested reviewers who never reviewed are listed as optional (`required_approvals: 2` to wait for them). The re-review handoff names whoever requested the changes.
- **Optional 3-round circuit breaker:** Disabled by default for low-friction onboarding; set `circuit_breaker.enabled: true` to flag PRs exceeding `max_rounds` (default `3`) or 4+ replies on one thread.
- **Freshness & completeness:** Displays the last-checked UTC timestamp, whether API pagination was complete, and a `/truce` refresh hint (GitHub Actions does not run on standalone "Resolve conversation" clicks without a new commit or comment).

What the sticky PR comment looks like:

```markdown
### PR Truce · Round 1/3 · 1 blocking left

**Next:** Waiting on author (`@alice`) — _1 must-fix item(s) waiting on author; then `@bob` re-reviews_

#### Must fix (1)
- [ ] `blocking` Split retry worker to async queue — `src/webhooks/retry.ts:48`

<details><summary>AI suggestions — medium / unrated (1)</summary>

_The AI reviewer rated these medium or gave no severity, so they don't block. A maintainer can reply `/blocking` in a thread to promote one._

- `copilot-pull-request-reviewer` _(unrated)_ Consider extracting the backoff loop into a helper — `src/webhooks/retry.ts:71`

</details>

<details><summary>Non-blocking / nits (2)</summary>

- `nit` Rename `cfg` to `retryConfig` — `src/webhooks/retry.ts:12`
- `suggestion` Extract delay math into helper — `src/webhooks/retry.ts:63`

</details>

_Last checked: 2026-11-28 14:56 UTC · Data: complete · Comment `/truce` to refresh (resolving a thread alone does not re-trigger GitHub Actions)._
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
mode: summary
max_rounds: 3
max_thread_replies: 4
lock_contract_round: 1  # Round boundary used to count post-Round-1 threads in audit & dashboard
required_approvals: 1   # Approvals needed before "Ready to merge"; unreviewed requested reviewers become optional

classification:
  unlabeled_mode: triage         # triage | review_state | blocking | non_blocking
  blocking_prefixes: [blocking, blocker, issue, bug, security, important, critical, must, p0, p1]
  non_blocking_prefixes: [nit, nitpick, suggestion, thought, praise, question, chore, optional, fyi, minor, p2, p3]

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2
  unrated: collapse   # Bot comments with no severity (e.g. Copilot): collapse | needs_triage
  medium: collapse    # Bot comments rated medium (e.g. Gemini): collapse | needs_triage

defer:
  enabled: true
  allowed_authors: reviewer_or_maintainer
  issue_labels: ["pr-truce:deferred", "follow-up"]
  resolve_thread: true

circuit_breaker:
  enabled: false
  label: "needs-sync"
  escalate_to: []

gate:
  check_name: "PR Truce Gate"
  fail_on_circuit_breaker: false
  fail_on_needs_triage: false

dashboard:
  show_footer: true
```

</details>

## Security

- Runs strictly inside your GitHub Actions runner or local shell. Code and review comments never leave GitHub.
- No external backend, no telemetry, no mandatory LLM keys.
- **Base-branch config & command authorization:** The Action reads `.github/pr-truce.yml` from the PR's base branch via the GitHub API (ignoring unmerged PR modifications). An invalid config value (wrong type, unknown `mode`, out-of-range number) fails the job instead of silently falling back to defaults; unknown keys only log a warning. `/defer`, `/blocking`, `/non-blocking`, and `/sync-resolved` enforce participant/maintainer authorization, and `/defer` requires a bot-posted issue receipt before clearing a thread. Note that GitHub allows PR authors to resolve review conversations natively, so `PR Truce Gate` is a review-convergence workflow signal rather than a cryptographic security boundary — keep GitHub's **"Require a pull request before merging / Require approvals"** enabled in branch protection.
- **Minimal permissions & fork PRs:** Default `mode: summary` only needs `contents: read` and `pull-requests: write`. Add `issues: write` for `/defer`, and `checks: write` for `mode: gate`. Note that GitHub gives `pull_request` workflows from public forks a read-only `GITHUB_TOKEN`: `pr-truce` degrades gracefully with a warning rather than crashing, and full sticky comments/checks/defer apply to same-repo branch PRs.
- **Thread auto-resolve note:** GitHub's default `GITHUB_TOKEN` cannot call GraphQL `resolveReviewThread`. With `GITHUB_TOKEN`, `/defer` still creates the issue, posts the link, and turns `PR Truce Gate` green; pass a fine-grained PAT or GitHub App token only if you also want threads collapsed automatically. With a GitHub App token, also set the `bot-login` input to the app's bot login (e.g. `my-app[bot]`) so PR Truce recognizes its own `/defer` receipts.

## Tradeoffs

- **If you already use Graphite, Reviewable, or Gerrit**, you probably don't need `pr-truce`. Those tools have richer UIs and stacked-diff support; `pr-truce` is for teams sticking with standard GitHub PRs who want a lightweight check without paying for SaaS.
- **Vs. GitHub native "Require conversation resolution"**: GitHub's built-in rule treats a typo nit the same as a security bug. `pr-truce` only gates on blocking threads.
- **Vs. Danger JS**: Danger JS is great for custom per-repo CI scripts, but does not track push/review rounds, three-tier blocking/triage/nit classification, `/defer` issue creation, or circuit breakers out of the box.
- **Heuristic classification**: Unlabeled comments rely on review state (`CHANGES_REQUESTED` vs. `COMMENTED`). Prefixing comments with `blocking:` or `nit:` (or using `/blocking` and `/non-blocking`) gives deterministic results.

## Development

```bash
npm install
npm run check   # tsc --noEmit, vitest, esbuild bundles
npm run demo    # offline audit + dashboard + distill preview
```

See [CONTRIBUTING.md](./CONTRIBUTING.md). Licensed under [MIT](./LICENSE).
