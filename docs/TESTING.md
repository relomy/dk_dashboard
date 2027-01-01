# Testing and verification

## Setup

- Check for `node_modules` before running project commands. If dependencies are absent, run `npm ci`.
- If npm cannot reach the registry from the sandbox, retry `npm ci` with network access before diagnosing registry or project configuration.
- If `gh auth status` fails in the sandbox, retry with elevated access before concluding the saved GitHub login is invalid or asking the user to log in again.
- Run Wrangler commands with a writable log path, as the package scripts do. If the sandbox blocks Wrangler's auth/config directory, retry with elevated access. Cloudflare operations also require Wrangler authentication or the R2 credentials documented below.

Before claiming completion:

1. For behavior changes, run tests covering the changed behavior with `npm test` or a narrower Vitest command. Documentation-only changes may skip tests.
2. For source changes, run `npm run lint` and `npm run format:check`. `npm run format` applies Oxfmt formatting. Both cover TypeScript and Markdown; for documentation-only changes, `npm run format:check` is enough.
3. Run `npm run build` for application source or build-configuration changes.
4. Run `npm run check:functions` when changing `functions/` or shared worker types.
5. For changes to the Live view (`src/routes/Live.tsx`, `src/lib/live*`) or snapshot handling (`src/lib/types.ts`, the snapshot model and its helpers), run the prod check and include its report in the PR (see below).
6. For changes to what a user sees (`src/components/`, `src/routes/`, `src/App.css`, `src/tailwind.css`, `src/lib/live*`, `src/lib/lineupRows.ts`), show each changed state by the evidence ladder in [Screenshots](#screenshots). A trailing `*` means "starts with": `src/lib/live*` matches any path beginning `src/lib/live`, such as the Live view models.

Completion criterion: all applicable checks have passed, or each failure and its impact is reported. Report commands, failures, and follow-up risks at handoff as described in [`docs/WORKFLOW.md`](WORKFLOW.md#handoff).

## TypeScript tooling

- The pre-commit hook formats, lints and typechecks staged TypeScript, formats
  staged Markdown, and checks
  the token budget, in about a second. It does not run tests: run the tests in
  item 1 yourself, and CI runs the full suite on every PR.
- Oxfmt formats dashboard TypeScript and all Markdown in CI and in the
  staged-file hook. The scripts keep the existing TypeScript file scope and
  exclude generated types.

- The lockfile pins the Git-tagged `ts-standard` release. When bumping the tag,
  update its exact peer versions together and verify a clean Node 22 install.
- Oxlint runs the shared TypeScript rules plus local Rules of Hooks, Exhaustive
  Deps, and Vite Fast Refresh checks. Exhaustive Deps blocks lint. The Fast
  Refresh check exempts shadcn primitives, which export variant helpers alongside
  components. ESLint still runs the remaining React Hooks recommended rules.
  The shared promise rules and typed `unsafe-*` rules apply to `.ts` and `.tsx`
  files; the needless-assertion rule applies to `.ts` files only. Test files that
  fail an `unsafe-*` rule are listed in a per-rule `off` override in
  `.oxlintrc.json`. Those lists may only shrink: fix new findings, and remove a
  file once it passes the rule. Review the React category defaults when bumping
  Oxlint so the local rule scope stays intentional.
- The shared size rules, `eslint/max-lines-per-function` (200 lines, blank lines
  and comments not counted) and `eslint/complexity` (40), apply to production
  code; test code is exempt. Functions that were already longer have a per-file
  override in `.oxlintrc.json`, set to their length. These numbers may only go
  down: lower one when its function shrinks, and remove its override once the
  function is at 200 or less. Keep `skipBlankLines` and `skipComments` on in each
  one, or the count changes.
- Typed lint uses the app, Vite, Functions, and scripts TypeScript projects.
  The Functions lint project includes tests with Node and Worker types.
  `npm run check:functions` checks production Functions separately.
- The compiler projects retain the dashboard's existing indexed-access
  behavior. Enabling the shared stricter setting requires a separate migration.

## Screenshots

A PR that changes the paths in item 6 includes screenshots of each affected screen.

Show each changed state as an evidence ladder; the fixtures carry the rigor:

1. **Real route, from the fixtures.** Screenshots show each changed state on its real route, from the mock fixtures, at 390px and 1440px wide, in dark mode (the default theme), unless the issue asks otherwise. A change that adds or alters a UI state adds or adjusts fixture data in `public/mock/` in the same diff. Producer captures there stay as produced (see [`PRODUCER_FIXTURE.md`](../public/mock/PRODUCER_FIXTURE.md)): put hand-made state in a new synthetic snapshot, like `snapshots/live-mock-nfl-live-card.json`, and record it in `PRODUCER_FIXTURE.md` as not a producer capture.
2. **Isolated render.** When the fixtures can't express a state (today: empty, loading and error; see #280), an isolated render on `/dev/ui`, labelled as isolated, is acceptable. `/dev/ui` (`src/routes/DesignSystem.tsx`) is a fixed gallery, so add the changed component in that state to it in the same diff.
3. **Unverified.** Otherwise the PR says `Screenshots: unverified` and gives the reason, written after rungs 1 and 2 were tried or ruled out. A missing statement is a blocking finding.

- "After" screenshots at 390px and 1440px are required. Show "before" beside them when the base can be served; 390px is enough. "After" alone is acceptable otherwise.
- Capture in mock mode: run `VITE_USE_MOCK=true npm run dev`, then open the route (for example `/live/golf`, `/live/mlb`, `/live/cfb`, `/history`; for golf columns load `snapshots/live-mock-golf.json`, see [`PRODUCER_FIXTURE.md`](../public/mock/PRODUCER_FIXTURE.md)). Mock mode serves `public/mock/` fixtures and a synthetic `friend` session, so no login is needed.
- The snapshots are in `public/mock/snapshots/`; the README's [Mock mode](../README.md#mock-mode) section explains how to load one, including the live in-progress card. When the changed state is absent from them (for example a completed contest), add it as a synthetic snapshot (rung 1) rather than skipping it.
- The sticky app header (`src/components/AppShell.tsx`) covers cards near the top: scroll a card into view before tapping it.
- Trains show as a rail from 768px up and as tabs on phones (`useIsPhone`, below 768px, in `src/components/live/CommandCenter.tsx`): check train changes at both 390px and 1440px.

## Prod check

`npm run prod:check -- [<sport>...] [snapshots/live-<timestamp>.json]` runs the Live contract test's invariants (`src/lib/liveInvariants.ts`) and unread-field detector (`src/lib/liveUnreadPaths.ts`, allowlist in `src/lib/liveUnreadAllowlist.json`) against a real prod snapshot. It checks every sport in the snapshot unless you name some, and defaults to the latest snapshot (the one `latest.json` points at); pass a snapshot key to check that snapshot instead.

- Run it for the sports your change touches, or all of them (`nfl` and `golf` are in prod today).
- Paste the compact report (sections available, each VIP's card figures, invariant results, unread paths) into the PR. It never prints the raw snapshot.
- A sport the snapshot lacks, or the Live view can't render, is reported as skipped with a reason and doesn't fail the run; a run with no checked sport ends `NOTHING CHECKED` (exit 0), and says so when the snapshot has no sports at all, unless the snapshot records presence warnings.
- Exit code 0 is a pass; 1 is any failure (an invariant violation, an unallowlisted unread path, a presence warning, or a setup error). Fix the failure, or if it shows a producer bug, say so in the PR.
- Without a Cloudflare login, dispatch the **Prod Check** workflow (Actions tab or the GitHub app) with the `snapshot` and `sports` inputs; the report lands in its job summary. For a PR, also pass its number as `pr`: the run checks that PR's head with the branch's code and posts the compact report as a comment on the PR, so you need not paste it (a `pr` run only comments; it never opens a fixture PR). Link the run in the PR.
  - **What a `pr` run trusts.** The PR's code (`npm ci`, `prod:check`) runs with the R2 secrets, so it can read prod snapshots: dispatch it only for a PR you would give them to. A fork PR is refused before its code runs. That code gets a read-only repository token and no Actions cache; the comment comes from a separate job that runs none of it. The report is the PR code's own output, so a passing comment is only as trustworthy as that code.

  It reads R2 through its S3-compatible API with the `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `CLOUDFLARE_ACCOUNT_ID` repository secrets (an R2 token with Object Read only, scoped to the `dk-dashboard-data` bucket). A passing run commits nothing; a run that fails the Live contract (outcome `dashboard`) opens a draft PR adding the trimmed snapshot to `contract/prod-fixtures/`, with the report in the body (see `public/mock/PRODUCER_FIXTURE.md`). The report also lists the snapshot's **presence warnings** (each with its path and rule). A run that fails only on those (outcome `producer`) commits nothing: it uploads the trimmed snapshot as a run artifact and opens an issue here with the report and a link to it, for a dk_results fix. This workflow's token can't open issues in dk_results, so move or copy the issue. `dashboard` wins when both kinds fail. Run locally, `npm run prod:check` never opens a PR; it reads R2 the same way when those three variables are set in your shell. See [ADR-0006](adr/0006-prod-check-runs-in-github-actions-on-demand.md).

- The report's first line shows the snapshot's **producer commit**, shortened, or `unknown` for an older snapshot. To confirm the snapshot came from the producer you just deployed, pass the full SHA: `npm run prod:check -- --expect-commit <sha>`, or the workflow's `expect_commit` input. The run stops before checking any sport if the stamp is not that commit or a descendant of it (compared through GitHub's compare API on dk_results); retry once the producer has run. A `null` or missing stamp fails the expectation with its own message.
- Locally it reads R2 read-only with your Cloudflare login (`wrangler r2 object get --remote`). When the login is missing it prints `npx wrangler login`; run that, then rerun the check. Do not paste credentials anywhere.
