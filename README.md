<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/hero-light.svg" />
    <img alt="PR Truce — End 12-round PR ping-pong" src="./assets/hero-dark.svg" width="100%" />
  </picture>

  <br /><br />

  <p>
    <a href="https://github.com/LL333111/pr-truce/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI" alt="CI Status" /></a>
    <a href="https://github.com/LL333111/pr-truce/releases"><img src="https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&color=0969da&label=release" alt="Release" /></a>
    <a href="https://www.npmjs.com/package/pr-truce"><img src="https://img.shields.io/npm/v/pr-truce?style=flat-square&color=cb3837&logo=npm&logoColor=white" alt="npm" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/architecture-zero--server-6366f1?style=flat-square" alt="Zero-Server Architecture" />
  </p>

  <p>
    <strong>
      <a href="#-see-it-in-action">See It in Action</a> ·
      <a href="#-try-it-in-5-seconds">5-Sec Audit CLI</a> ·
      <a href="https://ll333111.github.io/pr-truce/">Live Playground</a> ·
      <a href="#-install-in-60-seconds">Install Action</a> ·
      <a href="#-why-pr-truce-vs-alternatives">Comparison</a> ·
      <a href="#-security--privacy">Security</a> ·
      <a href="./README.zh-CN.md">中文文档</a>
    </strong>
  </p>
</div>

---

## Why PR Truce?

Every engineering team has lived through the pull request that goes **10+ review rounds and refuses to die**:

- Style `nit` comments block merging just as hard as real bugs.
- Round 2 brings brand-new critiques on files nobody touched since Round 1 (**scope creep**).
- Saying *"let's fix that in a follow-up"* turns into an argument because nobody tracks follow-ups.
- AI review bots (CodeRabbit, Cursor Bugbot, Copilot, Codex, Claude) never know when code is *"good enough"* and keep generating fresh nits on every push.

**PR Truce fixes PR ping-pong with mechanism design, not polite guidelines.** One zero-server GitHub Action + read-only diagnostic CLI keeps human and AI reviews converging in **2–3 rounds**.

---

## ⚡ See It in Action

Watch a blocked PR clear in one reply: **`/defer`** turns a blocking thread into a tracked Follow-up Issue while open `nit:` comments stay cleanly out of the merge gate.

<p align="center">
  <img src="./assets/demo-truce-flow.svg" alt="PR Truce live workflow: blocking thread deferred to Issue, PR Truce Gate turns green" width="100%" />
</p>

> 🎮 **Want to click around with zero login?** Open the [**Interactive Playground**](https://ll333111.github.io/pr-truce/) (or open [`docs/index.html`](./docs/index.html) locally) to simulate `blocking:`, `nit:`, `/defer`, Round 2+ Scope Creep, AI Bot caps, and the 3-round Circuit Breaker live.

---

## 🔍 Try It in 5 Seconds (Read-Only CLI)

Before installing anything in your repo, run a **100% read-only audit** on your recent PRs to see how bad review ping-pong actually is — and export a shareable SVG report card for Slack, X, or your team retro:

```bash
# 1. Instant offline showcase (no GitHub token needed)
npx pr-truce demo

# 2. Diagnose any public or private GitHub repo (uses gh auth or GITHUB_TOKEN)
npx pr-truce audit owner/repo --limit 50

# 3. Export a shareable SVG card (dark or light theme) or Markdown report
npx pr-truce audit owner/repo --format svg --out ping-pong-audit.svg
npx pr-truce audit owner/repo --format markdown --out ping-pong-audit.md
```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/audit-card-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/audit-card-light.svg" />
    <img alt="PR Truce shareable SVG audit report card" src="./assets/audit-card-dark.svg" width="100%" />
  </picture>
</p>

<details>
<summary>📺 Watch the live terminal output (<code>npx pr-truce audit</code>)</summary>
<br />
<p align="center">
  <img src="./assets/demo-audit.svg" alt="Animated terminal demo of npx pr-truce audit" width="100%" />
</p>
</details>

---

## 🧠 How Convergence Works

Instead of letting reviews drift into an unbounded loop, PR Truce turns review into a **monotonically converging state machine** ([read the full model](./docs/CONVERGENCE_MODEL.md)):

```mermaid
flowchart LR
    subgraph Before["Before: Unbounded Ping-Pong"]
        direction LR
        B1["Round 1<br/>Nits mixed with bugs"] --> B2["Round 2+<br/>New scope creep"]
        B2 --> B3["Round 6...12<br/>AI + human nit loops"]
        B3 --> B2
    end

    subgraph After["With PR Truce: Converges in 2-3 Rounds"]
        direction LR
        A1["Round 1<br/>Lock Blocking Contract"] --> A2["Fix Blockers or<br/>Reply /defer -> Issue"]
        A2 --> A3["Round > 3?<br/>Circuit Breaker -> 5m Sync"]
        A2 --> A4["0 Blocking Left<br/>PR Truce Gate Green"]
        A3 --> A4
    end
```

### The 6 Convergence Mechanisms

| # | Mechanism | What It Stops |
| :-: | :--- | :--- |
| **1** | **Blocking-Only Gate (`PR Truce Gate`)** | Splits 🔴 **Blocking** (`blocking:`, `issue:`, `bug:`, `security:`, `[P0]`/`[P1]`) from ⚪ **Non-Blocking** (`nit:`, `suggestion:`, `[P2]`/`[P3]`). Gate passes as soon as blocking hits `0`. |
| **2** | **Round-1 Contract Lock & Scope Creep Alert** | Freezes Round 1 blocking items into a checklist and flags brand-new Round 2+ comments on files untouched since Round 1. |
| **3** | **One-Reply `/defer`** | Converts any review thread into a linked GitHub Follow-up Issue (with file path, line, and link) and clears it from the merge gate. |
| **4** | **3-Round Circuit Breaker** | Trips past `max_rounds` (default `3`) or 4+ replies on one thread, applies `needs-sync`, and nudges both sides to take a 5-min huddle or push a direct commit. |
| **5** | **AI Bot Noise Policy** | Automatically downgrades stylistic AI nits and caps new non-critical AI bot comments after Round 2 (CodeRabbit, Cursor Bugbot, Copilot, Codex, Claude, Greptile, Qodo). |
| **6** | **Rule Distiller (`pr-truce distill`)** | Mines recurring historical PR comments straight into `REVIEW.md`, `CLAUDE.md`, or `.cursor/rules/pr-truce.mdc` so the same feedback never repeats twice. |

---

## ⚖️ Why PR Truce vs. Alternatives

| Capability | **PR Truce** | GitHub Native Check | Danger JS | Graphite / Reviewable | AI Reviewers (CodeRabbit / Bugbot) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Zero servers & zero SaaS lock-in** | ✅ | ✅ | ✅ | ❌ SaaS | ❌ SaaS |
| **Blocking vs. Nit merge gate** | ✅ | ❌ All-or-nothing | ⚠️ Custom code | ⚠️ Partial | ❌ Adds more comments |
| **Round-1 Contract + Scope Creep warning** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **One-reply `/defer` → Follow-up Issue** | ✅ | ❌ Manual UI | ❌ | ❌ | ❌ |
| **3-Round Circuit Breaker + Attention Set** | ✅ | ❌ | ❌ | ⚠️ Attention only | ❌ |
| **Caps AI bot multi-round nit loops** | ✅ | ❌ | ❌ | ❌ | ❌ Causes them |
| **5-sec repo audit CLI + SVG report card** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Auto-distills `REVIEW.md` / `CLAUDE.md`** | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 🚀 Install in 60 Seconds

### Option A: One-command setup (Recommended)

Run inside your repository root:

```bash
npx pr-truce init
```

This scaffolds `.github/workflows/pr-truce.yml` and `.github/pr-truce.yml` with sensible defaults.

### Option B: Manual workflow file

<details>
<summary>Copy <code>.github/workflows/pr-truce.yml</code> manually</summary>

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

### Enable the Merge Gate

In **GitHub → Settings → Branches → Branch protection rules**:
- Require the **`PR Truce Gate`** status check.
- Replace GitHub's all-or-nothing *"Require conversation resolution before merging"* so **real bugs block merges while `nit:` comments never hold up shipping**.

---

## 💬 Slash Commands Inside PRs

| Command | Where to reply | What PR Truce does |
| :--- | :--- | :--- |
| `/defer [optional title]` | Review thread reply | Creates a linked follow-up GitHub Issue (`pr-truce:deferred`), unblocks `PR Truce Gate`, and auto-resolves thread (with PAT) |
| `/non-blocking` | Review thread reply | Downgrades the thread so it does not block `PR Truce Gate` |
| `/blocking` | Review thread reply | Upgrades the thread to a mandatory merge blocker |
| `/sync-resolved [note]` | PR comment | Logs the decision from a quick call/huddle and clears the circuit breaker |
| `/truce` | PR comment | Forces a fresh refresh of the sticky convergence dashboard |

---

## 🧪 Distill Past Reviews into `REVIEW.md` / `CLAUDE.md` / Cursor Rules

Stop arguing over the same recurring pitfalls across PRs. Mine your repo's review history locally (zero LLM key required):

```bash
# Generate REVIEW.md (default — works for humans & AI bots)
npx pr-truce distill owner/repo --limit 50 --out REVIEW.md

# Generate CLAUDE.md section for Claude Code
npx pr-truce distill owner/repo --target claude-md --out CLAUDE.md

# Generate Cursor always-apply rule (.mdc)
npx pr-truce distill owner/repo --target cursor-rules --out .cursor/rules/pr-truce.mdc
```

---

## 🔒 Security & Privacy

PR Truce is designed for security-conscious and enterprise teams:

- **Zero external servers:** Runs 100% inside your GitHub Actions runner or local terminal. Your source code and PR comments **never leave GitHub**.
- **Zero telemetry & zero mandatory LLM API keys:** Pure deterministic TypeScript engine bundled into a single Node 24 file.
- **Minimal, transparent `GITHUB_TOKEN` permissions:**

| Permission | Why it's needed |
| :--- | :--- |
| `contents: read` | Read optional `.github/pr-truce.yml` config |
| `pull-requests: write` | Post/update the single sticky dashboard comment & apply `needs-sync` label |
| `issues: write` | Create linked follow-up Issues when someone replies `/defer` |
| `checks: write` | Create & update the native `PR Truce Gate` Check Run in-place |

> **Honest GitHub quirk:** GitHub's default `GITHUB_TOKEN` cannot invoke GraphQL `resolveReviewThread`. With default `GITHUB_TOKEN`, `/defer` still creates the Follow-up Issue, replies with the link, and immediately turns `PR Truce Gate` green; pass a fine-grained PAT or GitHub App token if you also want threads collapsed automatically.

---

## ⚙️ Configuration (`.github/pr-truce.yml`)

Optional — works out of the box with zero configuration.

<details>
<summary>View full configuration options</summary>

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

dashboard:
  show_footer: true              # Set false to hide the subtle "Powered by PR Truce" footer
```

</details>

---

## 🛠️ Development & Contributing

```bash
npm install
npm run check   # typecheck + vitest unit tests + esbuild single-file bundles
npm run demo    # run instant offline showcase
```

Contributions are warmly welcome! Read [CONTRIBUTING.md](./CONTRIBUTING.md) and [docs/CONVERGENCE_MODEL.md](./docs/CONVERGENCE_MODEL.md) to get started.

---

<div align="center">
  <sub>If PR Truce saved your team from even one 12-round PR spiral, consider giving it a ⭐ on GitHub!</sub><br />
  <sub>Released under the <a href="./LICENSE">MIT License</a>.</sub>
</div>
