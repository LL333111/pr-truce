<div align="center">

# pr-truce

**One Must-fix list from every AI and human code review.**

Keep CodeRabbit, Gemini, Copilot and your teammates reviewing.<br>
pr-truce reads what each of them actually flagged, folds the noise, and tells everyone what blocks the merge.

[![CI](https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI)](https://github.com/LL333111/pr-truce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&label=release&color=8250df)](https://github.com/LL333111/pr-truce/releases)
[![GitHub Action](https://img.shields.io/badge/GitHub%20Action-zero%20servers-2ea44f?style=flat-square&logo=githubactions&logoColor=white)](#quick-start)
[![License: MIT](https://img.shields.io/badge/license-MIT-gray?style=flat-square)](./LICENSE)

[Quick start](#quick-start) · [How it works](#how-it-works) · [Playground](https://ll333111.github.io/pr-truce/) · [Commands](#commands) · [Configuration](#configuration) · [中文](./README.zh-CN.md)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.svg">
  <img alt="Before: 23 AI and human review comments in one list. After: one pr-truce comment with 2 must-fix items and the rest folded away." src="./assets/hero-light.svg" width="880">
</picture>

</div>

## Why

AI reviewers comment on every push, and each one speaks its own dialect. CodeRabbit says *Major*, Gemini says *medium*, Copilot says nothing at all. A race condition lands in the same list as a rename suggestion, nobody can tell what actually blocks the merge, and every push buys the PR another round.

pr-truce turns all of it into **one sticky comment** that answers a single question: *what must change before this merges?*

- **Must fix**: human `blocking:` comments, `CHANGES_REQUESTED` reviews, and AI findings the bot itself rated Critical, Major or high.
- **Folded**: nits, AI Minor/Trivial/low/medium findings, and unrated AI suggestions, one click away and never in the way.
- **`/defer`**: one reply turns any thread into a linked follow-up issue and clears it from the merge gate.
- **Next**: who owns the next move (author, which reviewer, or *Ready to merge*), always up to date.

## Tested on real reviews

| What we ran | Result |
| :--- | :--- |
| **1,107 real AI review comments** from 89 public repositories | **74% folded** out of the Must-fix list, **0** left for manual triage |
| 400 CodeRabbit comments | Severity matched CodeRabbit's own rating on **400 / 400** |
| 400 Gemini Code Assist comments | Severity matched Gemini's own rating on **400 / 400** |
| A real team's PR history, replayed through the engine | **20 / 20** approved, merged PRs reported *Ready to merge* |

It started with a pull request that went **18 review rounds, 34 commits and 70 files** before it was closed and restarted. Every review was careful; there was simply no shared list of what blocked the merge. pr-truce is that list.

## Quick start

Add `.github/workflows/pr-truce.yml`:

```yaml
name: PR Truce

on:
  pull_request:
    types: [opened, reopened, synchronize, ready_for_review, converted_to_draft, review_requested]
  pull_request_review:
    types: [submitted, edited, dismissed]
  pull_request_review_comment:
    types: [created, edited]
  issue_comment:
    types: [created]
  schedule:
    - cron: "*/15 * * * *"   # keeps every summary fresh, fork PRs included
  workflow_dispatch:

permissions:
  contents: read
  pull-requests: write
  # issues: write   # enable /defer follow-up issues
  # checks: write   # enable the PR Truce Gate merge check (mode: gate)

concurrency:
  group: pr-truce-${{ github.event.pull_request.number || github.event.issue.number || 'sweep' }}
  cancel-in-progress: false

jobs:
  truce:
    if: github.event_name != 'issue_comment' || github.event.issue.pull_request != null
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: LL333111/pr-truce@v0.4.0
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

Push it, then comment `/truce` on any open PR. Your first summary appears in seconds.

Prefer a generator? `npx pr-truce init` writes the workflow and a commented `.github/pr-truce.yml` for you (`--defer` and `--mode gate` turn on the extras).

**Turn on the merge gate** when you're ready: set `mode: gate` in `.github/pr-truce.yml`, uncomment `checks: write`, and require **`PR Truce Gate`** in your branch protection rules. It passes as soon as the Must-fix list is empty, even with nits still open.

## How it works

Every PR event re-evaluates the whole review timeline and updates one comment. No server, no database, no state to drift.

**It reads each AI reviewer in its own language.** CodeRabbit's Critical/Major/Minor/Trivial headers, Gemini's high/medium/low badges, `[P0]`–`[P3]` tags, and Conventional Comments prefixes (`blocking:`, `nit:`, `suggestion:` …) all map onto one scale. Known reviewers out of the box: CodeRabbit, Gemini Code Assist, Copilot, Cursor Bugbot, Codex, Claude, Greptile and Qodo.

**It keeps humans in charge.** A human `blocking:` comment or a request for changes always lands in Must fix. Unlabeled human questions go to *Needs confirmation*, so a real concern is never quietly dropped. Any thread can be moved with `/blocking` or `/non-blocking`.

**It fits how your team already works.**
- **Solo repos with an AI reviewer:** the AI reviews are the review. You own every next step, and the comment says *Ready to merge* the moment nothing blocks.
- **Approve instead of resolve:** when a reviewer approves after their last comment, their threads count as settled. No more clicking *Resolve* on fifteen conversations.
- **One approval or two:** one approval means ready by default; other requested reviewers show as optional. Set `required_approvals: 2` to wait for both.
- **The right re-reviewer:** after a push, the handoff names whoever actually asked for the changes.

**It keeps late AI noise out.** After round 2, new non-critical AI comments are folded automatically, so a fresh push doesn't reopen the review.

<details>
<summary><b>See a full sticky comment</b></summary>

```markdown
### PR Truce · Round 1/3 · 1 blocking left

**Next:** Waiting on author (`@alice`) — _1 must-fix item(s) waiting on author; then `@bob` re-reviews_

#### Must fix (1)
- [ ] `blocking` Split retry worker to async queue — `src/webhooks/retry.ts:48`

<details><summary>AI suggestions — medium / unrated (1)</summary>

- `copilot-pull-request-reviewer` _(unrated)_ Consider extracting the backoff loop into a helper — `src/webhooks/retry.ts:71`

</details>

<details><summary>Non-blocking / nits (2)</summary>

- `nit` Rename `cfg` to `retryConfig` — `src/webhooks/retry.ts:12`
- `suggestion` Extract delay math into helper — `src/webhooks/retry.ts:63`

</details>
```

Try every state in the [interactive playground](https://ll333111.github.io/pr-truce/), which runs the real engine in your browser.

</details>

## Commands

| Command | Where | What it does |
| :--- | :--- | :--- |
| `/defer [title]` | Thread reply | Opens a linked follow-up issue and clears the thread from the gate |
| `/blocking` | Thread reply | Moves the thread into Must fix |
| `/non-blocking` | Thread reply | Moves the thread out of Must fix |
| `/truce` | PR comment | Refreshes the summary now |
| `/sync-resolved [note]` | PR comment | Records a sync decision and clears the optional round limit |

## Audit any repo in 30 seconds

See how your team's reviews really go, read-only, nothing to install:

```bash
npx pr-truce audit owner/repo --limit 50
```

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

Look at a time window with `--since 30d` (or a date like `2026-11-01`). Export it as Markdown (`--format markdown`) or a shareable SVG card (`--format svg --out audit.svg`), or try `npx pr-truce demo` offline.

Then turn your team's recurring feedback into a rules file your AI tools follow:

```bash
npx pr-truce distill owner/repo --out REVIEW.md
npx pr-truce distill owner/repo --target claude-md --out CLAUDE.md
npx pr-truce distill owner/repo --target cursor-rules --out .cursor/rules/pr-truce.mdc
```

## Why pr-truce

| | pr-truce | GitHub "require conversation resolution" | Danger JS | Hosted review platforms |
| :--- | :---: | :---: | :---: | :---: |
| Reads each AI reviewer's own severity | ✅ | — | write it yourself | — |
| Gates only on what actually blocks | ✅ | every thread blocks | write it yourself | varies |
| `/defer` to a follow-up issue | ✅ | — | — | varies |
| Says who owns the next step | ✅ | — | — | ✅ |
| Runs in your own Actions runner, free | ✅ | ✅ | ✅ | — |

## Private by design

- Runs entirely inside your GitHub Actions runner. Code and comments never leave GitHub.
- No backend, no telemetry, no LLM API key.
- Starts with two permissions (`contents: read`, `pull-requests: write`); add `issues: write` and `checks: write` only for the features you turn on.
- Reads its config from the base branch, so a pull request can't loosen its own rules, and a typo in the config fails loudly instead of being silently ignored.

## Configuration

Everything is optional; the defaults work out of the box. Put overrides in `.github/pr-truce.yml`.

<details>
<summary>All options with defaults</summary>

```yaml
mode: summary             # summary | gate
max_rounds: 3
max_thread_replies: 4
lock_contract_round: 1
required_approvals: 1     # approvals before "Ready to merge"

classification:
  unlabeled_mode: triage  # triage | review_state | blocking | non_blocking
  blocking_prefixes: [blocking, blocker, issue, bug, security, important, critical, must, p0, p1]
  non_blocking_prefixes: [nit, nitpick, suggestion, thought, praise, question, chore, optional, fyi, minor, p2, p3]
  blocking_patterns: ['^\s*🚨', '\bdo not merge\b']        # your team's own markers (regex)
  non_blocking_patterns: ['^\s*💅', '\btake it or leave it\b']

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2           # fold new non-critical AI comments after this round
  unrated: collapse       # AI comments with no rating: collapse | needs_triage
  medium: collapse        # AI comments rated medium: collapse | needs_triage

defer:
  enabled: true
  allowed_authors: reviewer_or_maintainer
  issue_labels: ["pr-truce:deferred", "follow-up"]
  resolve_thread: true

circuit_breaker:
  enabled: false          # flag PRs past max_rounds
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

<details>
<summary>Action inputs and outputs</summary>

**Inputs:** `github-token` (required), `mode`, `max-rounds`, `bot-login` (set it to your app's bot login, e.g. `my-app[bot]`, when you run with a GitHub App token).

**Outputs:** `round`, `blocking-count`, `needs-triage-count`, `non-blocking-count`, `ai-suggestion-count`, `gate-passed`, `waiting-on`, `circuit-breaker-tripped`, `data-complete`.

</details>

## Contributing

Issues and pull requests are welcome, and the [good first issues](https://github.com/LL333111/pr-truce/labels/good%20first%20issue) are a great place to start.

```bash
npm install
npm run check   # typecheck, tests, bundles
npm run demo    # offline audit, dashboard and distill preview
```

See [CONTRIBUTING.md](./CONTRIBUTING.md). MIT licensed.
