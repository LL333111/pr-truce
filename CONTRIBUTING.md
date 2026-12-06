# Contributing to pr-truce

Thanks for helping turn review noise into one clear Must-fix list.

## Architecture

- `src/core/`: the pure, deterministic engine (no I/O, fully unit-tested)
  - `ai-adapters.ts`: reads each AI reviewer's own severity format (CodeRabbit, Gemini, `[P1]` tags, …)
  - `classifier.ts`: Conventional Comments, slash commands, AI bot policy, `/defer` receipts
  - `rounds.ts`: review rounds and who owns the next step
  - `engine.ts`: Must fix / Needs confirmation / folded lists, gate verdict, optional round limit
  - `dashboard.ts`: the sticky PR comment
  - `audit.ts`, `distill.ts`: the read-only `audit` and `distill` CLI reports
- `src/github/client.ts`: a thin native-`fetch` GitHub GraphQL + REST client
- `src/action/index.ts`: GitHub Action entrypoint (bundled into `dist/action/index.js`)
- `src/cli/index.ts`: `pr-truce` CLI (`init`, `audit`, `distill`, `demo`)

## Running locally

```bash
npm install
npm run check   # typecheck, tests, bundles
npm run demo    # offline audit, dashboard and distill preview
```

## Pull requests

- Keep PRs focused, and add tests in `tests/` for any new rule, AI format or state transition.
- Run `npm run build` and commit `dist/` when your change touches the Action: CI checks that `dist/` matches the source.
- This repo dogfoods pr-truce on its own PRs, so you'll see the sticky comment on yours.
