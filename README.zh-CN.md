# 🛡️ PR Truce（PR 停战协议）

**终结来回十几轮的 PR Review 乒乓球。**

一个**零服务器、纯 GitHub Action + 诊断 CLI** 的开源 PR 收敛引擎：让团队的每次 PR Review 稳定收敛在 **2~3 轮以内**，同时兼容**人工 Review** 和 **AI Review Bot**。

[English README](./README.md)

---

## 为什么做 PR Truce？

几乎每个研发团队都踩过同一个坑——一个 PR 来回 review 了十几次，几乎停不下来：
- 命名/风格这类 `nit` 小建议，和真正的 Bug 一样卡死合入；
- 第 2、3 轮不断在没改过的代码上提出新意见（**挤牙膏 / Scope Creep**）；
- 想说“以后再优化”，又怕说完就忘，只能继续在评论区扯皮；
- 团队接入 AI Review 工具（CodeRabbit、Cursor Bugbot、Copilot、Claude）后，AI 没有“够好了”的概念，每次 push 又冒出一堆新建议。

**PR Truce 不靠“口头自觉”，而是用机制保证 PR 必然收敛：**

1. **5 秒仓库体检（`npx pr-truce audit`）** — 扫描历史 PR，算出平均轮次、最惨 Top 5 PR、Scope Creep 占比、AI 噪音占比，一键导出报告发团队群。
2. **只卡真问题的真门禁（`PR Truce Gate`）** — 自动把评论分成「🔴 Blocking（必须改）」和「⚪ Non-Blocking / Nit（小建议）」。只要红灯清零，Check 就变绿放行。
3. **第 1 轮契约锁 + Scope Creep 预警** — 锁定第 1 轮必须改的清单；第 2 轮以后在未改文件上新冒出来的意见自动标出警告。
4. **一句 `/defer` 终结扯皮** — 在任意评论线程下回复 `/defer`，自动创建关联 Follow-up Issue（带文件路径、行号、原评论链接）并**自动关闭当前线程**。
5. **3 轮自动熔断器** — 超过 3 轮（或单条线程来回回复 ≥4 条），自动贴 `needs-sync` 标签叫停打字，提示转 5 分钟语音或 Reviewer 直接 push commit，对齐后回 `/sync-resolved` 解除。
6. **AI Bot 防死循环 + 历史规则提炼（`pr-truce distill`）** — 自动降级 AI 的 nitpick、限制 AI 非致命评论轮次，并能从历史 PR 评论自动提炼出 `REVIEW.md` / `CLAUDE.md`，让同一种坑绝不吵第二次。

> **零服务器、无需注册 SaaS、不强制填 LLM Key**，只用 GitHub 自带的 `GITHUB_TOKEN` 即可跑全套功能。

---

## 5 秒上手体验

无需配置，直接离线跑一遍完整演示（含体检报告 + 熔断 PR 看板 + 自动提炼 `REVIEW.md`）：

```bash
npx pr-truce demo
```

体检任意 GitHub 仓库：

```bash
npx pr-truce audit owner/repo --limit 50
# 导出 Markdown 报告发飞书 / Slack / 团队复盘：
npx pr-truce audit owner/repo --format markdown --out ping-pong-report.md
```

把仓库过去反复提过的 Review 意见自动提炼成 `REVIEW.md`：

```bash
npx pr-truce distill owner/repo --limit 50 --out REVIEW.md
```

---

## 60 秒接入 GitHub Action

在仓库新增 `.github/workflows/pr-truce.yml`：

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

然后在仓库 **Settings → Branches → Branch protection rules** 里勾选 **`PR Truce Gate`** 作为 Required status check，就可以告别“一条 nit 卡住整个 PR”的痛苦！

---

## PR 评论区快捷指令

| 指令 | 回复位置 | 作用 |
| :--- | :--- | :--- |
| `/defer [可选标题]` | 代码行评论线程 | 一键转成关联 Follow-up Issue 并自动关闭该线程 |
| `/non-blocking` | 代码行评论线程 | 降级为非阻断项，不再卡住合入门禁 |
| `/blocking` | 代码行评论线程 | 升级为必须解决的阻断项 |
| `/sync-resolved [结论]` | PR 评论区 | 记录语音对齐结论并解除 3 轮熔断器 |
| `/truce` | PR 评论区 | 手动刷新顶部收敛看板 |

---

## 本地开发

```bash
npm install
npm run check   # 类型检查 + 单元测试 + esbuild 打包
npm run demo    # 离线运行完整演示
```

## 开源协议

[MIT](./LICENSE)
