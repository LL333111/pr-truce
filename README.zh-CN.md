<div align="center">

# pr-truce

**把所有 AI 和人工 code review，合成一张 Must fix 清单。**

CodeRabbit、Gemini、Copilot 和你的同事照常 review。<br>
pr-truce 读懂每一位 reviewer 真正标了什么，把噪音折叠起来，告诉所有人到底什么挡着合并。

[![CI](https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI)](https://github.com/LL333111/pr-truce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&label=release&color=8250df)](https://github.com/LL333111/pr-truce/releases)
[![GitHub Action](https://img.shields.io/badge/GitHub%20Action-zero%20servers-2ea44f?style=flat-square&logo=githubactions&logoColor=white)](#快速开始)
[![License: MIT](https://img.shields.io/badge/license-MIT-gray?style=flat-square)](./LICENSE)

[快速开始](#快速开始) · [工作原理](#工作原理) · [在线模拟器](https://ll333111.github.io/pr-truce/) · [评论指令](#评论指令) · [配置项](#配置项) · [English](./README.md)

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.svg">
  <img alt="之前：23 条 AI 和人工 review 评论混在一起。之后：一条 pr-truce 评论，2 条必改，其余全部折叠。" src="./assets/hero-light.svg" width="880">
</picture>

</div>

## 为什么需要它

AI reviewer 每次 push 都会评论一遍，而且各说各的话：CodeRabbit 说 *Major*，Gemini 说 *medium*，Copilot 干脆不标。一个竞态 bug 和一条改名建议躺在同一个列表里，没人能一眼看出到底什么挡着合并，每 push 一次，PR 就又多一轮。

pr-truce 把这一切收拢成**一条置顶评论**，只回答一个问题：*合并前到底必须改什么？*

- **Must fix**：人工的 `blocking:` 评论、`CHANGES_REQUESTED` review，以及 bot 自己标为 Critical、Major 或 high 的 AI 发现。
- **折叠**：nit、AI 标的 Minor/Trivial/low/medium，以及没有评级的 AI 建议，点一下就能看，但绝不挡路。
- **`/defer`**：回复一句就把任意线程转成关联的后续 issue，并移出合并门禁。
- **Next**：下一步该谁动（作者、哪位 reviewer，还是 *Ready to merge*），始终是最新的。

## 用真实 review 验证过

| 测试内容 | 结果 |
| :--- | :--- |
| 89 个公开仓库的 **1,107 条真实 AI review 评论** | **74% 被折叠**出 Must fix 清单，需要人工逐条确认的：**0** |
| 400 条 CodeRabbit 评论 | 严重级别与 CodeRabbit 自己标的 **400 / 400** 一致 |
| 400 条 Gemini Code Assist 评论 | 严重级别与 Gemini 自己标的 **400 / 400** 一致 |
| 一个真实团队的 PR 历史，完整回放 | **20 / 20** 个已批准并合并的 PR 都显示 *Ready to merge* |

它源自一个走了 **18 轮 review、34 个 commit、70 个文件**最后关掉重来的 PR。每一轮 review 都很认真，只是没有一张大家都认的"挡合并"清单。pr-truce 就是这张清单。

## 快速开始

新建 `.github/workflows/pr-truce.yml`：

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
  # issues: write   # 启用 /defer 建后续 issue
  # checks: write   # 启用 PR Truce Gate 合并检查（mode: gate）

concurrency:
  group: pr-truce-${{ github.event.pull_request.number || github.event.issue.number || 'sweep' }}
  cancel-in-progress: false

jobs:
  truce:
    if: github.event_name != 'issue_comment' || github.event.issue.pull_request != null
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: LL333111/pr-truce@v0.5.0
        with:
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

推上去，在任意打开的 PR 下评论 `/truce`，几秒后就能看到第一份摘要。

想一键生成？`npx pr-truce init` 会帮你写好 workflow 和带注释的 `.github/pr-truce.yml`（加 `--defer`、`--mode gate` 开启进阶功能）。

**准备好了就打开合并门禁**：在 `.github/pr-truce.yml` 设 `mode: gate`，取消 `checks: write` 的注释，并在分支保护规则里勾选 **`PR Truce Gate`**。Must fix 清单一清空它就通过，nit 没处理也不影响。

## 工作原理

每个 PR 事件都会重新计算完整的 review 时间线，只更新一条评论。没有服务器，没有数据库，没有会漂移的状态。

**用每个 AI reviewer 自己的语言读它。** CodeRabbit 的 Critical/Major/Minor/Trivial、Gemini 的 high/medium/low 徽章、`[P0]`–`[P3]` 标签，以及 Conventional Comments 前缀（`blocking:`、`nit:`、`suggestion:` …）都映射到同一套级别。开箱即认：CodeRabbit、Gemini Code Assist、Copilot、Cursor Bugbot、Codex、Claude、Greptile、Qodo。

**人说了算。** 人工的 `blocking:` 评论或 Request changes 一定进 Must fix；没有标注的人工提问进 *Needs confirmation*，真正的顾虑绝不会被悄悄丢掉。任何线程都能用 `/blocking` 或 `/non-blocking` 改判。

**贴合团队现有的习惯。**
- **一个人的仓库 + AI reviewer**：AI 的 review 就是 review，下一步永远是你自己，没有挡合并的问题就立刻显示 *Ready to merge*。
- **用批准代替 resolve**：reviewer 在自己最后一条评论之后批准，他开的线程就算解决了，不用再一个个点 *Resolve*。
- **一个批准还是两个**：默认一个批准即可合并，其他被请求的人显示为可选；设 `required_approvals: 2` 就等齐两人。
- **找对复审人**：push 之后，交接对象就是真正提出修改的那个人。

**挡住后来的 AI 噪音。** 第 2 轮之后，AI 新提的非致命评论自动折叠，新的 push 不会把 review 重新打开。

<details>
<summary><b>看一条完整的置顶评论</b></summary>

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

在[在线模拟器](https://ll333111.github.io/pr-truce/)里可以试遍所有状态，浏览器里跑的就是真实引擎。

</details>

## 评论指令

| 指令 | 位置 | 作用 |
| :--- | :--- | :--- |
| `/defer [标题]` | 线程回复 | 创建关联的后续 issue，并把线程移出门禁 |
| `/blocking` | 线程回复 | 移入 Must fix |
| `/non-blocking` | 线程回复 | 移出 Must fix |
| `/truce` | PR 评论 | 立即刷新摘要 |
| `/sync-resolved [结论]` | PR 评论 | 记录对齐结论，解除可选的轮次上限 |

## 30 秒诊断任意仓库

只读，不用安装，看看你们团队的 review 实际是什么样：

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

用 `--since 30d`（或 `2026-11-01` 这样的日期）只看某段时间。可导出 Markdown（`--format markdown`）或可分享的 SVG 卡片（`--format svg --out audit.svg`），也可以离线跑 `npx pr-truce demo`。

再把团队反复提的意见提炼成 AI 工具会遵守的规则文件：

```bash
npx pr-truce distill owner/repo --out REVIEW.md
npx pr-truce distill owner/repo --target claude-md --out CLAUDE.md
npx pr-truce distill owner/repo --target cursor-rules --out .cursor/rules/pr-truce.mdc
```

## 为什么选 pr-truce

| | pr-truce | GitHub "require conversation resolution" | Danger JS | 托管式 review 平台 |
| :--- | :---: | :---: | :---: | :---: |
| 读懂每个 AI reviewer 自己标的级别 | ✅ | — | 需要自己写 | — |
| 只挡真正挡合并的问题 | ✅ | 每条线程都挡 | 需要自己写 | 视平台而定 |
| `/defer` 转后续 issue | ✅ | — | — | 视平台而定 |
| 告诉你下一步该谁动 | ✅ | — | — | ✅ |
| 跑在你自己的 Actions runner 上，免费 | ✅ | ✅ | ✅ | — |

## 隐私优先

- 完全运行在你自己的 GitHub Actions runner 里，代码和评论不出 GitHub。
- 无后端、无遥测、不需要 LLM API key。
- 起步只要两个权限（`contents: read`、`pull-requests: write`），用到哪个功能再加 `issues: write` 或 `checks: write`。
- 配置从 base 分支读取，PR 改不了自己的规则；配置写错会直接报错，而不是悄悄失效。

## 配置项

全部可选，默认值开箱即用。需要覆盖时写在 `.github/pr-truce.yml`。

<details>
<summary>全部选项及默认值</summary>

```yaml
mode: summary             # summary | gate
max_rounds: 3
max_thread_replies: 4
lock_contract_round: 1
required_approvals: 1     # 显示 "Ready to merge" 需要的批准数

classification:
  unlabeled_mode: triage  # triage | review_state | blocking | non_blocking
  blocking_prefixes: [blocking, blocker, issue, bug, security, important, critical, must, p0, p1]
  non_blocking_prefixes: [nit, nitpick, suggestion, thought, praise, question, chore, optional, fyi, minor, p2, p3]
  blocking_patterns: ['^\s*🚨', '\bdo not merge\b']        # your team's own markers (regex)
  non_blocking_patterns: ['^\s*💅', '\btake it or leave it\b']

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2           # 这一轮之后，AI 新提的非致命评论自动折叠
  unrated: collapse       # 没有评级的 AI 评论：collapse | needs_triage
  medium: collapse        # 标为 medium 的 AI 评论：collapse | needs_triage

defer:
  enabled: true
  allowed_authors: reviewer_or_maintainer
  issue_labels: ["pr-truce:deferred", "follow-up"]
  resolve_thread: true

circuit_breaker:
  enabled: false          # 标出超过 max_rounds 的 PR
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
<summary>Action 输入与输出</summary>

**输入：** `github-token`（必填）、`mode`、`max-rounds`、`bot-login`（用 GitHub App token 运行时，设为该 App 的 bot 账号，如 `my-app[bot]`）。

**输出：** `round`、`blocking-count`、`needs-triage-count`、`non-blocking-count`、`ai-suggestion-count`、`gate-passed`、`waiting-on`、`circuit-breaker-tripped`、`data-complete`。

</details>

## 参与贡献

欢迎提 issue 和 PR，[good first issues](https://github.com/LL333111/pr-truce/labels/good%20first%20issue) 是不错的起点。

```bash
npm install
npm run check   # 类型检查、测试、打包
npm run demo    # 离线预览 audit、看板和 distill
```

详见 [CONTRIBUTING.md](./CONTRIBUTING.md)。MIT 协议。
