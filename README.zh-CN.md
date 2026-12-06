# pr-truce

把 AI 和人工 review 评论合成一张 **Must fix** 清单。一个零服务器的 GitHub Action：读取每个 AI reviewer 自己标的严重级别，把 nit 和未评级的建议折叠起来，让 PR 不再一轮接一轮地来回 review。

[![CI](https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI)](https://github.com/LL333111/pr-truce/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&label=release)](https://github.com/LL333111/pr-truce/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-gray?style=flat-square)](./LICENSE)

[快速开始](#快速开始) · [工作原理](#工作原理) · [在线模拟器](https://ll333111.github.io/pr-truce/) · [配置项](#配置项) · [取舍说明](#取舍与边界) · [English](./README.md)

## 背景

现在 AI review bot 每次 push 都会评论一遍。CodeRabbit、Gemini Code Assist、Copilot、Cursor 标严重级别的方式各不相同，有的干脆不标，于是一个竞态 bug 和一条改名建议混在同一个列表里，谁也没法一眼看出合并前到底必须改什么。每次 push 又来一批，PR 就又多一轮。

人工 review 也有同样的问题：我们有一个 PR 走了 18 轮、34 个 commit、70 个文件，最后没合并就关掉重来了。那些 review 都是认真的 `[P1]` 检查，但因为没有一份大家认可的"挡合并"清单，也没有快速拆出后续事项的办法，每次 push 都会触发新一轮完整 review。

`pr-truce` 在每个 PR 上维护一条置顶评论，回答"合并前必须改什么"：

- **Must fix**：人工的 blocking 评论、`CHANGES_REQUESTED` review，以及 bot 自己标为 Critical/Major/high 的 AI 评论。
- **Needs confirmation**：没有标注的人工评论，保证真 bug 不会被悄悄藏起来。
- **折叠起来**：nit、AI 标的 Minor/Trivial/low，以及完全没有评级的 AI 评论（大部分 Copilot 评论）。
- **`/defer`**：回复一句就把这条 thread 转成关联的后续 issue。
- **可选熔断**：超过 3 轮 review 的 PR 会被标出来。

我们用 89 个公开仓库的 1107 条真实 inline 评论（2026 年 12 月）测过：400 条 CodeRabbit 和 400 条 Gemini 评论的分类，全部和 bot 自己标的级别一致。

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
  Opened after Round 1  █████████░░░░░░░░░░░   44.0%
  Non-blocking / nits   ███░░░░░░░░░░░░░░░░░   14.9%
  4+ reply threads      █░░░░░░░░░░░░░░░░░░░    3.0%
  AI bot threads        ░░░░░░░░░░░░░░░░░░░░    0.0%

Longest Review Loops (Top 3)
  #105   18 rounds    1.8d   65 comments  feat(billing): batch retry worker for webh...
  #86     6 rounds    1.2d   24 comments  fix(export): stream large CSV downloads...
  #83     6 rounds    1.5d   24 comments  refactor(auth): unify tenant token checks...
```

也支持导出 Markdown（`--format markdown`）、静态 SVG 卡片（`--format svg --out audit.svg`），或直接运行离线示例 `npx pr-truce demo`。

### 2. 接入 GitHub Action（默认仅摘要，10 分钟跑通）

在仓库根目录执行，生成 `.github/workflows/pr-truce.yml` 和 `.github/pr-truce.yml`：

```bash
npx pr-truce init
```

默认启用 **`mode: summary`**，只申请最小权限（`contents: read` 与 `pull-requests: write`）：仅更新 1 条置顶评审摘要，不会自动打标签或阻塞合入。

提交并推送后，在任意打开的 PR 下评论 `/truce` 即可立即看到第一份摘要。

团队用顺手后可按需开启进阶能力：
- **启用 `/defer` 转 Issue**：在工作流中取消 `issues: write` 注释（或初始化时加 `--defer`）。
- **启用强制合入门禁**：将 `.github/pr-truce.yml` 的 `mode` 设为 `gate`，取消 `checks: write` 注释（或加 `--mode gate`），并在 **Settings → Branches → Branch protection rules** 中勾选 **`PR Truce Gate`**。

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
  # issues: write   # 取消注释以启用 /defer 创建 Follow-up Issue
  # checks: write   # 切换 mode 为 'gate' 时取消注释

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

## 工作原理

每次 PR 更新或评论触发时，`pr-truce` 会分页拉取完整时间线并原地更新唯一一条置顶摘要评论（开启 `mode: gate` 时同步更新 `PR Truce Gate` Check Run）：

- **三档诚实分类**：首屏直接展开 **Must fix（必改项）** 和 **Needs confirmation（未标注人类 `COMMENTED` 评论，防漏真 bug）**，同时折叠 `nit:` / AI 降噪建议、已延期项和已解决项。
- **AI 中级 / 未评级建议单独折叠**：读取各 AI reviewer 自己标的严重级别（CodeRabbit 的 Critical/Major/Minor/Trivial、Gemini 的 high/medium/low、`[P1]`/`[P2]` 标签）。标为 medium 的 bot 评论（约占 Gemini 评论的三分之二）和完全没有评级的 bot 评论（大多数 Copilot 评论）放进折叠的 **AI suggestions — medium / unrated** 区，不挡合并；维护者在线程里回复 `/blocking` 可升级为必改项，也可把 `ai_bot_policy.medium` / `ai_bot_policy.unrated` 设为 `needs_triage` 改为逐条人工确认。
- **适配"批准代替 resolve"的团队**：reviewer 在自己最后一条评论之后批准，他开的线程就视为已解决（和批准一起提交的 `blocking:` 评论除外）。默认一个批准即显示 **Ready to merge**，被请求但一直没 review 的人列为可选（设 `required_approvals: 2` 则等他们）。复审交接优先指向提出 Request changes 的人。
- **一个人的仓库 + AI reviewer**：没有请求人类 reviewer、只有作者和 AI bot 参与时，AI 的 review 就算作 review 轮次，下一步永远是作者自己；没有挡合并的问题时直接显示 **Ready to merge**，不会一直等一个不存在的 reviewer。
- **可靠幂等的 `/defer`**：只有权限符合（默认线程评审者或仓内维护者）且 Follow-up Issue 创建成功后，才将该线程标为已延期并附 Issue 链接；重试同一指令不会重复建单。
- **AI Bot 降噪封顶**：自动降级风格类 nit，并在第 2 轮后封顶 CodeRabbit / Cursor Bugbot / Copilot / Gemini Code Assist / Codex / Claude 等 AI Reviewer 的非致命新评论。
- **可选 3 轮熔断器**：默认关闭以降低首次试用摩擦；设置 `circuit_breaker.enabled: true` 后可提示超时轮次和拉锯线程。
- **时效与完整性提示**：摘要底部明确标注上次核对 UTC 时间、API 分页是否完整以及 `/truce` 手动刷新提示（GitHub Actions 不会因单独点击 Resolve conversation 而触发重跑）。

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
- **基分支配置与指令鉴权**：Action 通过 GitHub API 从 PR 的 **base 分支**读取 `.github/pr-truce.yml`（PR 自身修改配置不会放宽当前门禁）。配置值写错（类型不对、`mode` 取值未知、数字超出范围）会直接让 job 失败，不会悄悄换成默认值；未知的配置项只打 warning。`/defer`、`/blocking`、`/non-blocking`、`/sync-resolved` 均校验评论者权限，且 `/defer` 必须由 Bot 回帖确认建单回执才生效。由于 GitHub 原生允许 PR 作者手动 Resolve 对话，`PR Truce Gate` 属于团队协作收敛信号而非安全边界——分支保护请继续配合开启 **"Require approvals（至少一人批准）"**。
- **最小权限与 Fork PR 说明**：默认 `mode: summary` 仅需 `contents: read` 与 `pull-requests: write`；按需开启 `/defer` 时加 `issues: write`，开启 `mode: gate` 时加 `checks: write`。注意 GitHub 对来自公开 Fork 的 `pull_request` 事件仅授予只读 `GITHUB_TOKEN`，`pr-truce` 会降级告警而不崩溃；完整评论、门禁写入与 `/defer` 建单适用于同仓库分支 PR。
- **关于自动折叠线程**：GitHub 默认 `GITHUB_TOKEN` 不允许调用 GraphQL `resolveReviewThread`。默认情况下 `/defer` 仍会创建 Issue、回帖并让门禁变绿；仅当需要自动折叠线程时才需传入细粒度 PAT 或 GitHub App Token。使用 GitHub App Token 时，还需把 `bot-login` 输入设为该 App 的 bot 账号（如 `my-app[bot]`），PR Truce 才能认出自己发的 `/defer` 回执。

## 取舍与边界

- **如果你已经在用 Graphite、Reviewable 或 Gerrit**，大概率不需要 `pr-truce`；它面向希望留在原生 GitHub PR 流程、不想接入第三方 SaaS 的团队。
- **对比 GitHub 原生保护规则**：GitHub 的 *Require conversation resolution* 无法区分拼写 nit 和逻辑 Bug，`pr-truce` 补齐这一层粒度。
- **对比 Danger JS**：Danger JS 适合编写定制 CI 检查脚本，不内置轮次状态机、三档阻断/确认/非阻断分诊、`/defer` 建 Issue 和熔断逻辑。

## 本地开发与协议

```bash
npm install
npm run check   # 类型检查 + 单元测试 + esbuild 打包
npm run demo    # 离线演示 audit + 看板 + distill
```

贡献说明见 [CONTRIBUTING.md](./CONTRIBUTING.md)，基于 [MIT 协议](./LICENSE) 开源。
