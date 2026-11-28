# 🛡️ PR Truce

**End 12-round PR ping-pong.**

A zero-server GitHub Action referee, repo ping-pong audit CLI, and review-rule distiller that keeps pull request reviews converging in **2–3 rounds** — for both human reviewers and AI review bots.

[中文文档 (README.zh-CN.md)](./README.zh-CN.md)

---

## Why PR Truce?

Every engineering team has lived through the pull request that goes **10+ rounds and refuses to die**:
- Style `nit` comments block merging just as hard as real bugs.
- Round 2 brings brand-new critiques on lines nobody touched since Round 1 (*scope creep*).
- Saying *"let's fix that in a follow-up"* turns into an argument because nobody tracks follow-ups.
- AI review bots (CodeRabbit, Cursor Bugbot, Copilot, Claude) never know when code is *"good enough"* and keep finding new nitpicks on every push.

**PR Truce** fixes this with **mechanism design, not polite guidelines**:

1. **5-Second Repo Audit (`npx pr-truce audit`)** — Diagnose how bad PR ping-pong actually is in your repo and share the report with your team.
2. **Blocking-Only Merge Gate (`PR Truce Gate`)** — Separates 🔴 **Blocking** from ⚪ **Non-Blocking / Nits**. Gate turns green the moment blocking items hit zero — even while optional nits stay open.
3. **Round-1 Review Contract + Scope Creep Detection** — Locks Round 1 blocking items into a checklist and flags brand-new Round 2+ comments on untouched files.
4. **One-Click `/defer`** — Reply `/defer` on any review thread to turn it into a tracked GitHub Follow-up Issue (with file path, line, and link) and **auto-resolve the thread**.
5. **Automatic 3-Round Circuit Breaker** — Trips past `max_rounds` (or 4+ replies on one thread), applies `needs-sync`, and nudges both sides to take a 5-minute huddle or push a direct commit.
6. **AI Bot Noise Cap + Rule Distillation (`pr-truce distill`)** — Caps non-critical AI bot review rounds and mines recurring past PR comments straight into a drop-in `REVIEW.md` / `CLAUDE.md`.

> **Zero servers. Zero SaaS lock-in. Zero mandatory LLM keys.** Runs entirely inside GitHub Actions using `GITHUB_TOKEN`.

---

## Try It in 5 Seconds (No Install)

Run an instant offline showcase:

```bash
npx pr-truce demo
```

Audit any GitHub repository (public or private):

```bash
npx pr-truce audit owner/repo --limit 50
# Export a shareable Markdown report for Slack / team retro:
npx pr-truce audit owner/repo --format markdown --out ping-pong-report.md
```

Distill recurring review comments into `REVIEW.md` (works with human reviewers, Claude Code, Cursor, CodeRabbit):

```bash
npx pr-truce distill owner/repo --limit 50 --out REVIEW.md
```

### Sample `audit` Output

```text
🛡️  PR TRUCE — Ping-Pong Audit Report
Repository: acme/payments-api  ·  PRs analyzed: 4  ·  Threshold: >3 rounds
────────────────────────────────────────────────────────────────────────

Review Convergence Summary
  Avg rounds / PR   : 2.8   (Median: 2 · P90: 4 · Max: 4)
  Ping-pong PRs     : 2/4 (50%) exceeded 3 rounds
  Avg PR lifetime   : 4.5 days   (Total review threads: 12)

Why Reviews Keep Looping (Root-Cause Breakdown)
  Round 2+ Scope Creep  ████████░░░░░░░░░░░░   41.7%
  Non-Blocking / Nits   ██████████░░░░░░░░░░   50.0%
  4+ Reply Ping-Pong    ██░░░░░░░░░░░░░░░░░░    8.3%
  AI Bot Comments       █████░░░░░░░░░░░░░░░   25.0%

🔥 Worst Ping-Pong Offenders (Top 4)
  #412    4 rounds    9.0d    9 comments  feat(billing): support idempotent webhook…
  #409    4 rounds    5.3d    3 comments  fix(invoices): prevent N+1 query when exp…
```

---

## Install the GitHub Action (60 Seconds)

Add `.github/workflows/pr-truce.yml` to your repository:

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

> **Tip:** In **Settings → Branches → Branch protection rules**, require the **`PR Truce Gate`** status check instead of GitHub's all-or-nothing *"Require conversation resolution before merging"* — now real bugs block merges while `nit:` comments never hold up shipping.

---

## Slash Commands Inside PRs

| Command | Where | What it does |
| :--- | :--- | :--- |
| `/defer [optional title]` | Reply in review thread | Creates a linked follow-up GitHub Issue and resolves the thread automatically |
| `/non-blocking` | Reply in review thread | Downgrades the thread so it does not block `PR Truce Gate` |
| `/blocking` | Reply in review thread | Marks the thread as mandatory blocking |
| `/sync-resolved [note]` | PR comment | Logs the decision from a quick call/huddle and clears the circuit breaker |
| `/truce` | PR comment | Forces a fresh update of the sticky convergence dashboard |

---

## Configuration (`.github/pr-truce.yml`)

Optional — works out of the box with sensible defaults. Customize anytime:

```yaml
max_rounds: 3
max_thread_replies: 4
lock_contract_round: 1

classification:
  unlabeled_mode: review_state   # review_state | blocking | non_blocking
  blocking_prefixes: [blocking, blocker, issue, bug, security, must, p0, p1]
  non_blocking_prefixes: [nit, nitpick, suggestion, thought, praise, question, chore, optional]

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2                  # Cap non-critical AI bot comments after Round 2

defer:
  enabled: true
  issue_labels: ["pr-truce:deferred", "follow-up"]
  resolve_thread: true

circuit_breaker:
  label: "needs-sync"
  escalate_to: []                # e.g. ["@tech-lead"]

gate:
  check_name: "PR Truce Gate"
  fail_on_circuit_breaker: false
```

---

## Development

```bash
npm install
npm run check   # typecheck + unit tests + esbuild bundles
npm run demo    # run instant offline showcase
```

## License

[MIT](./LICENSE)
