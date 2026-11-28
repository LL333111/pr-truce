<div align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/hero-light.svg" />
    <img alt="PR Truce — 终结来回十几轮的 PR Review 乒乓球" src="./assets/hero-dark.svg" width="100%" />
  </picture>

  <br /><br />

  <p>
    <a href="https://github.com/LL333111/pr-truce/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/LL333111/pr-truce/ci.yml?style=flat-square&label=CI" alt="CI Status" /></a>
    <a href="https://github.com/LL333111/pr-truce/releases"><img src="https://img.shields.io/github/v/release/LL333111/pr-truce?style=flat-square&color=0969da&label=release" alt="Release" /></a>
    <a href="https://www.npmjs.com/package/pr-truce"><img src="https://img.shields.io/npm/v/pr-truce?style=flat-square&color=cb3837&logo=npm&logoColor=white" alt="npm" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-2ea043?style=flat-square" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/%E6%9E%B6%E6%9E%84-%E9%9B%B6%E6%9C%8D%E5%8A%A1%E5%99%A8-6366f1?style=flat-square" alt="零服务器架构" />
  </p>

  <p>
    <strong>
      <a href="#-%E6%95%88%E6%9E%9C%E6%BC%94%E7%A4%BA">效果演示</a> ·
      <a href="#-5-%E7%A7%92%E4%BD%93%E6%A3%80-cli">5 秒体检 CLI</a> ·
      <a href="https://ll333111.github.io/pr-truce/">在线试玩</a> ·
      <a href="#-60-%E7%A7%92%E4%B8%80%E9%94%AE%E6%8E%A5%E5%85%A5">60 秒接入</a> ·
      <a href="#-%E4%B8%8E%E7%8E%B0%E6%9C%89%E6%96%B9%E6%A1%88%E5%AF%B9%E6%AF%94">方案对比</a> ·
      <a href="#-%E5%AE%89%E5%85%A8%E4%B8%8E%E9%9A%90%E7%A7%81">安全说明</a> ·
      <a href="./README.md">English</a>
    </strong>
  </p>
</div>

---

## 为什么做 PR Truce？

几乎每个研发团队都踩过同一个坑——**一个 PR 来回 review 了十几次，几乎停不下来**：

- 命名/风格这类 `nit` 小建议，和真正的 Bug 一样卡死合入；
- 第 2、3 轮不断在没改过的代码上提出新意见（**挤牙膏 / Scope Creep**）；
- 想说“以后再优化”，又怕说完就忘，只能继续在评论区扯皮；
- 团队接入 AI Review 工具（CodeRabbit、Cursor Bugbot、Copilot、Codex、Claude）后，AI 没有“够好了”的概念，每次 push 又冒出一堆新建议。

**PR Truce 不靠“口头自觉”，而是用机制保证 PR 在 2–3 轮内必然收敛。** 零服务器、纯 GitHub Action + 只读体检 CLI，同时治人也治 AI。

---

## ⚡ 效果演示

看看一句 **`/defer`** 如何终结扯皮：自动把阻断评论转成关联 Follow-up Issue，同时保留未关闭的 `nit:` 不卡合入，门禁瞬间由红变绿：

<p align="center">
  <img src="./assets/demo-truce-flow.svg" alt="PR Truce 工作流演示：回复 /defer 自动建 Issue 且 PR Truce Gate 变绿" width="100%" />
</p>

> 🎮 **免登录在线试玩**：打开 [**PR Truce Playground**](https://ll333111.github.io/pr-truce/)（或直接在本地浏览器打开 [`docs/index.html`](./docs/index.html)），亲手点一遍 `blocking:`、`nit:`、`/defer`、Scope Creep 预警、AI Bot 降噪与 3 轮熔断器。

---

## 🔍 5 秒体检 CLI（纯只读、零副作用）

接入之前，先用一行只读命令扫描你们仓库的历史 PR，生成一份可直接发飞书 / Slack / 团队复盘的**高颜值 SVG 体检卡**：

```bash
# 1. 无需 Token，立刻离线体验完整演示
npx pr-truce demo

# 2. 纯只读体检任意公开或私有仓库（自动复用 gh 登录态或 GITHUB_TOKEN）
npx pr-truce audit owner/repo --limit 50

# 3. 导出可分享的暗/亮双主题 SVG 体检卡或 Markdown 报告
npx pr-truce audit owner/repo --format svg --out ping-pong-audit.svg
npx pr-truce audit owner/repo --format markdown --out ping-pong-audit.md
```

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/audit-card-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="./assets/audit-card-light.svg" />
    <img alt="PR Truce 可分享 SVG 体检卡示例" src="./assets/audit-card-dark.svg" width="100%" />
  </picture>
</p>

<details>
<summary>📺 查看终端动态体检演示（<code>npx pr-truce audit</code>）</summary>
<br />
<p align="center">
  <img src="./assets/demo-audit.svg" alt="终端运行 npx pr-truce audit 动态演示" width="100%" />
</p>
</details>

---

## 🧠 6 大硬核收敛机制

```mermaid
flowchart LR
    subgraph Before["改造前：发散死循环"]
        direction LR
        B1["第 1 轮<br/>Bug 与 nit 混在一起"] --> B2["第 2 轮+<br/>未改文件冒出新意见"]
        B2 --> B3["第 6...12 轮<br/>人 + AI 反复挑刺"]
        B3 --> B2
    end

    subgraph After["接入 PR Truce：2-3 轮单调收敛"]
        direction LR
        A1["第 1 轮<br/>锁定阻断验收清单"] --> A2["修复红灯 或<br/>回复 /defer 转 Issue"]
        A2 --> A3["超过 3 轮？<br/>自动熔断转 5 分钟语音"]
        A2 --> A4["阻断清零<br/>PR Truce Gate 变绿放行"]
        A3 --> A4
    end
```

1. **只卡真问题的门禁（`PR Truce Gate`）**：精准区分 🔴 Blocking（`blocking:`、`issue:`、`bug:`、`security:`、`[P0]`/`[P1]`）与 ⚪ Non-Blocking（`nit:`、`suggestion:`、`[P2]`/`[P3]`），红灯清零即放行。
2. **第 1 轮契约锁 + Scope Creep 预警**：锁定第 1 轮必须改的清单，第 2 轮以后在未改动文件上冒出的新意见自动预警。
3. **一句 `/defer` 终结扯皮**：在评论线程回 `/defer`，自动生成带文件路径/行号/原链的 Follow-up Issue，并立即解除门禁阻塞。
4. **3 轮自动熔断器**：超过 3 轮（或单线程回复 ≥ 4 条），自动打 `needs-sync` 标签叫停打字，引导 5 分钟语音拍板或 Reviewer 直接 push commit，对齐后回 `/sync-resolved` 解除。
5. **AI Review 防死循环**：自动降级 AI 的风格 nitpick，并在第 2 轮后封顶 AI 非致命新评论（内置兼容 CodeRabbit / Cursor Bugbot / Copilot / Codex / Claude / Greptile 等）。
6. **历史规则自动提炼（`pr-truce distill`）**：把反复吵过的历史评论一键沉淀为 `REVIEW.md`、`CLAUDE.md` 或 Cursor 规则（`.cursor/rules/pr-truce.mdc`），同一种坑绝不吵第二次。

---

## ⚖️ 与现有方案对比

| 能力 | **PR Truce** | GitHub 原生门禁 | Danger JS | Graphite / Reviewable | AI Review（CodeRabbit / Bugbot） |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **零服务器、无需注册 SaaS** | ✅ | ✅ | ✅ | ❌ 商业 SaaS | ❌ 商业 SaaS |
| **区分 Blocking 与 Nit 精准放行** | ✅ | ❌ 一刀切全卡 | ⚠️ 需手写脚本 | ⚠️ 部分支持 | ❌ 反而增加评论量 |
| **第 1 轮锁清单 + Scope Creep 预警** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **一句 `/defer` 自动转 Issue** | ✅ | ❌ 需手动点菜单 | ❌ | ❌ | ❌ |
| **3 轮自动熔断 + Attention Set** | ✅ | ❌ | ❌ | ⚠️ 仅提醒 | ❌ |
| **限制 AI Bot 多轮 nit 死循环** | ✅ | ❌ | ❌ | ❌ | ❌ 痛点来源 |
| **5 秒历史体检 CLI + SVG 分享卡** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **一键提炼 `REVIEW.md` / `CLAUDE.md`** | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 🚀 60 秒一键接入

在仓库根目录执行一行命令即可自动生成 `.github/workflows/pr-truce.yml` 与 `.github/pr-truce.yml`：

```bash
npx pr-truce init
```

然后在 GitHub 仓库 **Settings → Branches → Branch protection rules** 里将 **`PR Truce Gate`** 设为 Required status check（取代一刀切的 *"Require conversation resolution before merging"*）即可生效！

<details>
<summary>或手动创建 <code>.github/workflows/pr-truce.yml</code></summary>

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

---

## 💬 PR 评论区快捷指令

| 指令 | 回复位置 | 作用 |
| :--- | :--- | :--- |
| `/defer [可选标题]` | 代码行评论线程 | 创建关联 Follow-up Issue（`pr-truce:deferred`）并解除 `PR Truce Gate` 阻断 |
| `/non-blocking` | 代码行评论线程 | 降级为非阻断项，不再卡住合入门禁 |
| `/blocking` | 代码行评论线程 | 升级为必须解决的阻断项 |
| `/sync-resolved [结论]` | PR 评论区 | 记录语音对齐结论并解除 3 轮熔断器 |
| `/truce` | PR 评论区 | 手动刷新顶部 Sticky 收敛看板 |

---

## 🧪 一键提炼团队 Review 规范（适配人 + AI）

```bash
# 生成通用 REVIEW.md
npx pr-truce distill owner/repo --limit 50 --out REVIEW.md

# 生成 Claude Code 规范（CLAUDE.md）
npx pr-truce distill owner/repo --target claude-md --out CLAUDE.md

# 生成 Cursor 全局规则（.mdc）
npx pr-truce distill owner/repo --target cursor-rules --out .cursor/rules/pr-truce.mdc
```

---

## 🔒 安全与隐私

- **零外部服务器、零代码外传**：100% 运行在 GitHub Actions Runner 或本地终端，源码与评论绝不经过任何第三方服务。
- **零遥测、不强制填 LLM Key**：纯确定性 TypeScript 引擎，单文件 Node 24 打包。
- **最小权限透明声明**：仅需 `contents: read`、`pull-requests: write`、`issues: write`、`checks: write`。
- **关于自动 Resolve 线程**：GitHub 默认 `GITHUB_TOKEN` 无法调用 GraphQL `resolveReviewThread`，此时 `/defer` 仍会正常创建 Issue、回帖并让门禁变绿；如需自动折叠线程，可传入细粒度 PAT 或 GitHub App Token。

---

## 🛠️ 本地开发与开源协议

```bash
npm install
npm run check   # 类型检查 + 单元测试 + esbuild 打包
npm run demo    # 离线运行完整演示
```

详细收敛模型见 [docs/CONVERGENCE_MODEL.md](./docs/CONVERGENCE_MODEL.md)，欢迎提交 PR 与 Issue（[CONTRIBUTING.md](./CONTRIBUTING.md)）。本项目基于 [MIT 协议](./LICENSE) 开源。
