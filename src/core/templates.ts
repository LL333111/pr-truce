import type { ActionMode } from "./types.js";
import { DEFAULT_ACTION_REF } from "./version.js";

export interface InitTemplateOptions {
  actionRef?: string;
  maxRounds?: number;
  mode?: ActionMode;
  enableDefer?: boolean;
}

export function renderWorkflowTemplate(options: InitTemplateOptions = {}): string {
  const actionRef = options.actionRef?.trim() || DEFAULT_ACTION_REF;
  const mode: ActionMode = options.mode === "gate" ? "gate" : "summary";
  const enableDefer = Boolean(options.enableDefer);

  const issuesLine = enableDefer
    ? "  issues: write"
    : "  # issues: write   # Uncomment to enable /defer issue creation";
  const checksLine =
    mode === "gate"
      ? "  checks: write"
      : "  # checks: write   # Uncomment when switching mode to 'gate'";

  return `name: PR Truce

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
${issuesLine}
${checksLine}

concurrency:
  group: pr-truce-\${{ github.event.pull_request.number || github.event.issue.number || 'sweep' }}
  cancel-in-progress: false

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
  const mode: ActionMode = options.mode === "gate" ? "gate" : "summary";
  return `# PR Truce Configuration
# Docs: https://github.com/LL333111/pr-truce

# 'summary' only updates the sticky PR review summary (recommended for getting started).
# Switch to 'gate' once your team wants to enforce the 'PR Truce Gate' branch check.
mode: ${mode}

max_rounds: ${maxRounds}
max_thread_replies: 4
lock_contract_round: 1
# Approvals needed before "Ready to merge"; other requested reviewers who never reviewed become optional
required_approvals: 1

classification:
  # triage | review_state | blocking | non_blocking
  unlabeled_mode: triage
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
  # Your team's own markers (regex, case-insensitive), checked before the prefixes above
  blocking_patterns: []        # e.g. ['^\\s*🚨', '\\bdo not merge\\b']
  non_blocking_patterns: []    # e.g. ['^\\s*💅', '\\btake it or leave it\\b']

ai_bot_policy:
  enabled: true
  downgrade_nits: true
  max_rounds: 2
  # Bot comments with no severity rating (e.g. Copilot): collapse | needs_triage
  unrated: collapse
  # Bot comments rated medium (e.g. Gemini): collapse | needs_triage
  medium: collapse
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
    - gemini-code-assist[bot]

defer:
  enabled: true
  # Who can confirm /defer: reviewer_or_maintainer | maintainer | anyone
  allowed_authors: reviewer_or_maintainer
  issue_labels:
    - "pr-truce:deferred"
    - "follow-up"
  resolve_thread: true

circuit_breaker:
  # Optional: set enabled: true to surface 3-round sync banners and 'needs-sync' labels
  enabled: false
  label: "needs-sync"
  escalate_to: []

gate:
  check_name: "PR Truce Gate"
  fail_on_circuit_breaker: false
  fail_on_needs_triage: false

dashboard:
  show_footer: true
`;
}
