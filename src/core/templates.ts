export interface InitTemplateOptions {
  actionRef?: string;
  maxRounds?: number;
}

export function renderWorkflowTemplate(options: InitTemplateOptions = {}): string {
  const actionRef = options.actionRef?.trim() || "v0.1.0";
  return `name: PR Truce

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
  group: pr-truce-\${{ github.event.pull_request.number || github.event.issue.number }}
  cancel-in-progress: true

jobs:
  truce:
    if: github.event_name != 'issue_comment' || github.event.issue.pull_request != null
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: LL333111/pr-truce@${actionRef}
        with:
          github-token: \${{ secrets.GITHUB_TOKEN }}
`;
}

export function renderConfigTemplate(options: InitTemplateOptions = {}): string {
  const maxRounds = options.maxRounds && options.maxRounds >= 1 ? Math.floor(options.maxRounds) : 3;
  return `# PR Truce Configuration — End 12-round PR ping-pong
# Docs: https://github.com/LL333111/pr-truce

max_rounds: ${maxRounds}
max_thread_replies: 4
lock_contract_round: 1

classification:
  # review_state | blocking | non_blocking
  unlabeled_mode: review_state
  blocking_prefixes:
    - blocking
    - blocker
    - issue
    - bug
    - security
    - important
    - critical
    - must
    - p0
    - p1
  non_blocking_prefixes:
    - nit
    - nitpick
    - suggestion
    - thought
    - praise
    - question
    - chore
    - optional
    - fyi
    - minor
    - p2
    - p3

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2
  known_bots:
    - coderabbitai[bot]
    - cursor[bot]
    - copilot-pull-request-reviewer[bot]
    - chatgpt-codex-connector[bot]
    - openai-codex[bot]
    - qodo-merge-pro[bot]
    - greptile-apps[bot]
    - claude[bot]
    - sourcery-ai[bot]
    - github-code-quality[bot]

defer:
  enabled: true
  issue_labels:
    - "pr-truce:deferred"
    - "follow-up"
  resolve_thread: true

circuit_breaker:
  label: "needs-sync"
  escalate_to: []

gate:
  check_name: "PR Truce Gate"
  fail_on_circuit_breaker: false

dashboard:
  show_footer: true
`;
}
