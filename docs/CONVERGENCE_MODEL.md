# How the PR Truce Convergence Engine Works

PR Truce treats pull request review as a **finite-step state machine** rather than an open-ended chat thread.

## 1. Review Round Counting (`src/core/rounds.ts`)

A naive counter treats every comment or every commit as a "round". PR Truce models real back-and-forth turns:

- **Round 1** begins on the first substantive non-author review event.
- **Round `N + 1`** begins only after:
  1. The author pushes at least one new commit strictly *after* Round `N` started, **and**
  2. A reviewer submits new review feedback strictly *after* that push.

Multiple comments inside one review batch stay in the same round. Multiple pushes without an intervening review stay in the same round.

## 2. Severity Classification Precedence (`src/core/classifier.ts`)

Each thread is classified deterministically in strict precedence order:

1. **Thread slash command override** (`/defer`, `/non-blocking`, `/blocking` — last command in thread wins).
2. **Conventional Comments decorations** (`(non-blocking)`, `(optional)`, `(if-minor)` override `issue`; `(blocking)` overrides `suggestion`).
3. **Conventional / bracket prefixes** (`blocking:`, `bug:`, `security:` vs `nit:`, `suggestion:`, `[nit]`).
4. **AI Bot Policy** (when enabled for recognized bots):
   - Non-critical comments opened after `ai_bot_policy.max_rounds` are capped to non-blocking (`suppressedByAiCap`).
   - Stylistic/refactor suggestions (`_🧹 Nitpick_`, `_🛠️ Refactor suggestion_`) are downgraded to non-blocking, while real bug/security flags stay blocking.
5. **Fallback for unlabeled human comments** (`review_state` default):
   - Submitted inside a `CHANGES_REQUESTED` review → `blocking`
   - Submitted inside a `COMMENTED` or `APPROVED` review → `non_blocking`

## 3. Monotonic Convergence Guarantees (`src/core/engine.ts`)

- **Locked Round-1 Contract:** Blocking items raised in Round `<= lock_contract_round` form the primary acceptance checklist.
- **Scope Creep Detection:** Brand-new unresolved threads opened after Round 1 on files untouched since Round 1 (or non-regression new comments) are explicitly highlighted with a one-click `/defer` recommendation.
- **Blocking-Only Gate (`PR Truce Gate`):** Passes as soon as `unresolvedBlocking.length === 0`, even when optional `nit` threads remain open.
- **Circuit Breaker:** Trips when `currentRound > max_rounds` (with open blocking items) **or** any unresolved thread bounces `>= max_thread_replies` messages. Cleared when either party records a synchronous resolution via `/sync-resolved <decision>`.
