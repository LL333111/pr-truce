# pr-truce

把 PR Review 收敛在 3 轮以内。一个零服务器的 GitHub Action 和只读仓库诊断 CLI，用来治理人工和 AI 评审里的无休止拉锯。

[![CI](https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI)](https://github.com/LL333111/pr-truce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&label=release)](https://github.com/LL333111/pr-truce/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-gray?style=flat-square)](./LICENSE)

[快速开始](#快速开始) · [工作原理](#工作原理) · [在线模拟器](https://ll333111.github.io/pr-truce/) · [配置项](#配置项) · [取舍说明](#取舍与边界) · [English](./README.md)

## 背景

之前我们有一个 PR 膨胀到了 18 轮、34 个 commit、70 个文件、65 条评论，最后不得不直接关闭重来。复盘下来，那次评审本身并不是吹毛求疵——队友做的都是认真的 `[P1]` 技术复测——真正导致停不下来的是：**缺少第 1 轮范围锁、缺少 `/defer` 快速拆出 follow-up 的出口、以及缺少在第 3 轮就叫停拆分或同步对齐的熔断机制**，每次新加改动都会触发新一轮深度复测。如果再叠加 `nit` 阻断合入和 AI Review 每次 push 反复加评，PR 很容易陷入死循环。

`pr-truce` 不靠口头约定，而是用跑在 GitHub Actions 里的轻量状态机约束收敛：只卡阻断项的门禁、第 1 轮验收清单锁、一句 `/defer` 转 Issue、以及 3 轮熔断器。

## 快速开始

### 1. 先只读诊断你的仓库（零副作用）

不装任何插件，直接扫描最近 PR 的真实轮次和发散原因：

```bash
npx pr-truce audit owner/repo --limit 50
```

示例输出：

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

也支持导出 Markdown（`--format markdown`）、静态 SVG 卡片（`--format svg --out audit.svg`），或直接运行离线示例 `npx pr-truce demo`。

### 2. 接入 GitHub Action

在仓库根目录执行，生成 `.github/workflows/pr-truce.yml` 和 `.github/pr-truce.yml`：

```bash
npx pr-truce init
```

然后在 **Settings → Branches → Branch protection rules** 中勾选 **`PR Truce Gate`** 作为 Required status check，替代 GitHub 一刀切的 *"Require conversation resolution before merging"*。

<details>
<summary>或手动添加 <code>.github/workflows/pr-truce.yml</code></summary>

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

## 工作原理

每次 PR 更新或评论触发时，`pr-truce` 会按真实时间线重算状态（完整模型见 [docs/CONVERGENCE_MODEL.md](./docs/CONVERGENCE_MODEL.md)），并原地更新唯一一条置顶评论和 `PR Truce Gate` Check Run：

- **只卡阻断项**：结合 Conventional Comments 前缀（`blocking:`、`issue:`、`bug:`、`security:`、`[P0]`/`[P1]` vs `nit:`、`suggestion:`、`question:`、`[P2]`/`[P3]`）与 Review 状态（`CHANGES_REQUESTED` vs `COMMENTED`）分类。未解决阻断项清零即放行，`nit` 线程不卡合入。
- **第 1 轮契约锁与 Scope Creep 提示**：锁定第 1 轮阻断清单；第 2 轮以后在未改动文件上新开的线程会自动标记预警。
- **一句 `/defer` 转 Issue**：在任意评论线程回复 `/defer`，自动创建关联 Follow-up Issue（附文件路径、行号与原评论链接）并移出阻断门禁。
- **3 轮熔断器**：超过 `max_rounds`（默认 3）或单线程回复达 4 条，自动打上 `needs-sync` 标签，引导转 5 分钟语音对齐或由 Reviewer 直接 push commit。
- **AI Bot 降噪封顶**：自动降级风格类 nit，并在第 2 轮后封顶 CodeRabbit / Cursor Bugbot / Copilot / Codex / Claude 等 AI Reviewer 的非致命新评论。

也可以直接打开本地 [`docs/index.html`](./docs/index.html) 或访问 [在线模拟器](https://ll333111.github.io/pr-truce/) 交互体验全部状态切换。

## 评论指令

| 指令 | 回复位置 | 作用 |
| :--- | :--- | :--- |
| `/defer [标题]` | 代码行评论线程 | 创建关联 Follow-up Issue（`pr-truce:deferred`）并移出阻断门禁 |
| `/non-blocking` | 代码行评论线程 | 降级为非阻断项 |
| `/blocking` | 代码行评论线程 | 升级为必须解决的阻断项 |
| `/sync-resolved [结论]` | PR 评论区 | 记录同步对齐结论并解除熔断器 |
| `/truce` | PR 评论区 | 手动刷新状态评论 |

## 提炼历史 Review 规则

基于本地确定性聚类从历史 PR 评论中提取团队反复踩的坑（不需要 LLM API Key）：

```bash
npx pr-truce distill owner/repo --limit 50 --out REVIEW.md
npx pr-truce distill owner/repo --target claude-md --out CLAUDE.md
npx pr-truce distill owner/repo --target cursor-rules --out .cursor/rules/pr-truce.mdc
```

## 配置项

`.github/pr-truce.yml` 为可选文件，不配也可开箱即用。详见英文版 [README.md#configuration](./README.md#configuration) 或仓库内置模板 [.github/pr-truce.yml](./.github/pr-truce.yml)。

## 安全说明

- 100% 运行在 GitHub Actions Runner 或本地终端，源码与评论不会传给任何外部服务器。
- 无后端、无遥测、不强制依赖外部 LLM Key。
- 最小权限声明：`contents: read`、`pull-requests: write`、`issues: write`、`checks: write`。
- 关于自动折叠线程：GitHub 默认 `GITHUB_TOKEN` 不允许调用 GraphQL `resolveReviewThread`。默认情况下 `/defer` 仍会创建 Issue、回帖并让门禁变绿；仅当需要自动折叠线程时才需传入细粒度 PAT 或 GitHub App Token。

## 取舍与边界

- **如果你已经在用 Graphite、Reviewable 或 Gerrit**，大概率不需要 `pr-truce`；它面向希望留在原生 GitHub PR 流程、不想接入第三方 SaaS 的团队。
- **对比 GitHub 原生保护规则**：GitHub 的 *Require conversation resolution* 无法区分拼写 nit 和逻辑 Bug，`pr-truce` 补齐这一层粒度。
- **对比 Danger JS**：Danger JS 适合编写定制 CI 检查脚本，不内置轮次状态机、第 1 轮清单锁、`/defer` 建 Issue 和熔断逻辑。

## 本地开发与协议

```bash
npm install
npm run check   # 类型检查 + 单元测试 + esbuild 打包
npm run demo    # 离线演示 audit + 看板 + distill
```

贡献说明见 [CONTRIBUTING.md](./CONTRIBUTING.md)，基于 [MIT 协议](./LICENSE) 开源。
