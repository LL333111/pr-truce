# Contributing to PR Truce

Thanks for helping end 12-round PR ping-pong!

## Architecture

- `src/core/` — Pure, deterministic TypeScript convergence engine (zero I/O, 100% unit-testable):
  - `classifier.ts`: Conventional Comments, informal tags, slash overrides, and AI bot policy
  - `rounds.ts`: Review round timeline counter and Gerrit-style Attention Set
  - `engine.ts`: Locked Round-1 Contract, Scope Creep detector, Circuit Breaker, and Gate Verdict
  - `dashboard.ts`: Sticky PR Markdown dashboard renderer
  - `audit.ts`: Repo-wide ping-pong audit metrics & terminal/Markdown renderers
  - `distill.ts`: Recurring review rule extractor & `REVIEW.md` generator
- `src/github/client.ts` — Thin native-`fetch` GitHub GraphQL + REST client (no heavy SDKs)
- `src/action/index.ts` — GitHub Action entrypoint (bundled into `dist/action/index.js`)
- `src/cli/index.ts` — `pr-truce` CLI entrypoint (`audit`, `distill`, `demo`)

## Running Locally

```bash
npm install
npm run check
npm run demo
```

## PR Ground Rules (Dogfooding!)

- Keep PRs focused (<300 LOC where practical).
- Add unit tests in `tests/` for any new rule, classifier pattern, or state transition.
- Run `npm run build` before pushing if you modified code that affects `dist/action/index.js`.
