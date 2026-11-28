# How the PR Truce Convergence Engine Works

PR Truce models pull request review as a **stateless, deterministic state machine** recomputed from the full PR timeline on every event.

## 1. Review Round Counting (`src/core/rounds.ts`)

A naive counter treats every comment or every commit as a "round". PR Truce models real human review turns:

- **Round 1** begins on the first substantive non-author human review event. Bot reviews and bot threads do not increment human review rounds.
- **Round `N + 1`** begins only after:
  1. The author pushes or force-pushes strictly *after* Round `N` started (using commit timestamps and `HeadRefForcePushedEvent` timestamps, or commit OID changes on subsequent reviews to stay resilient across rebases), **and**
  2. A human reviewer submits new review feedback after that push.

Multiple comments inside one review batch stay in the same round. Multiple pushes without an intervening human review stay in the same round.

## 2. Severity Classification Precedence (`src/core/classifier.ts`, `src/core/ai-adapters.ts`)

Each thread is classified deterministically in strict precedence order:

1. **Authorized slash overrides & verified `/defer` receipts** (line-start commands):
   - `/defer` only clears a thread once PR Truce creates (or reuses via `<!-- pr-truce:defer-source ... -->`) the follow-up Issue and posts a trusted bot/actor receipt marker (`<!-- pr-truce:deferred ... -->`). Every run reconciles unresolved `/defer` requests across all threads.
   - `/blocking` and `/non-blocking` require authorization (thread author or maintainer/collaborator; PR authors cannot self-downgrade human review threads).
2. **Conventional Comments decorations** (`(non-blocking)`, `(optional)`, `(if-minor)` override `issue`; `(blocking)` overrides `suggestion`).
3. **Conventional / bracket prefixes** (`blocking:`, `bug:`, `security:` vs `nit:`, `suggestion:`, `[nit]`, `[P1]`, `[P2]`).
4. **AI Bot Policy** (when enabled for recognized AI reviewers in `known_bots`, using structured per-bot header adapters rather than free-text keyword scanning):
   - Recognized critical/major/high badges (`Critical`/`Major` on CodeRabbit, `Critical`/`High` on Gemini Code Assist, explicit `Bug` headings on Cursor Bugbot) stay `blocking`.
   - Non-critical suggestions opened after `ai_bot_policy.max_rounds` are capped to non-blocking (`suppressedByAiCap`).
   - Recognized minor/trivial/low/nit badges are downgraded to `non_blocking` when `downgrade_nits` is enabled.
   - Unrecognized or medium-priority AI comments surface under **Needs confirmation** so real findings are neither guessed nor silently dropped.
5. **Fallback for unlabeled human comments** (`triage` default):
   - Submitted inside a `CHANGES_REQUESTED` review → `blocking`
   - Submitted inside an `APPROVED` review → `non_blocking`
   - Submitted inside a `COMMENTED` review → `needs_triage` (surfaced under **Needs confirmation** so real issues are never silently hidden; configurable to `review_state`, `blocking`, or `non_blocking`)

## 3. Attention Set & Convergence Signals (`src/core/rounds.ts`, `src/core/engine.ts`)

- **Decisive Review State:** Only `APPROVED` and `CHANGES_REQUESTED` reviews update a reviewer's approval/change-request status; inline `COMMENTED` thread replies do not erase an earlier `APPROVED` or `CHANGES_REQUESTED` verdict.
- **Blocking-Only Gate (`PR Truce Gate`):** Passes when `completeness.complete === true` and `unresolvedBlocking.length === 0` (and neither `fail_on_needs_triage` with open triage threads nor `fail_on_circuit_breaker` with a tripped breaker is triggered), even while optional `nit` threads remain open.
- **Optional Circuit Breaker:** Disabled by default (`circuit_breaker.enabled: false`). When enabled, flags PRs where `currentRound > max_rounds` with remaining unresolved blocking items, or any unresolved non-deferred blocking/triage thread has `>= max_thread_replies` human replies. Cleared when a maintainer or non-author reviewer posts `/sync-resolved <decision>`.
