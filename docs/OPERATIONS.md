# Operations

The Raspberry Pi's replay GIF command, its package and its releases are in [REPLAY_GIF.md](REPLAY_GIF.md).

## Runtime model

- Static SPA hosted on Cloudflare Pages.
- Pages Functions serve same-origin `/api/latest`, `/api/snapshot`, `/api/results`, `/api/replay` and `/api/replays`.
- Production API target is same-origin `/api/*`.

## Deploy (Cloudflare Pages)

- Build command: `npm run build`
- Output directory: `dist`
- SPA fallback: `public/_redirects` contains:

```txt
/* /index.html 200
```

Pages Functions runtime configuration:

- Add R2 binding `dk_dashboard_data` (bucket: `dk-dashboard-data`).
- Add D1 binding `AUTH_DB`.
- Add secret `SESSION_PEPPER` (required).
- Optional: `ALLOWED_ORIGINS` (comma-separated allowlist for state-changing routes).
- Optional: `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`, which together turn on Access sign-in. Turning it on and off: [`ACCESS_SIGN_IN.md`](ACCESS_SIGN_IN.md).
- Optional legacy secret `DASHBOARD_API_KEY` (no longer required for app user flows).
- API/auth fail-closed behavior: if `SESSION_PEPPER` is missing, auth/session endpoints return:
  - `500` JSON error envelope with `error.code = "server_misconfigured"`.

## Environment

- `VITE_API_BASE_URL` (optional): override API base for dev/preview.
- `VITE_USE_MOCK=true` (dev-only): route `/api/*` calls to `public/mock/*` fixtures.
- `VITE_MOCK_SNAPSHOT_ONLY=true` (dev-only, optional): synthesize `/api/latest` locally and point directly to one snapshot.
- `VITE_MOCK_SNAPSHOT_PATH` (dev-only, optional): snapshot path used by snapshot-only mode.

## Account bootstrap and recovery

Use these commands from the `dk_dashboard` repo root.

### First owner account (production/remote D1)

```bash
npm run auth:migrate:remote
npm run auth:bootstrap-owner -- --username <owner_username> --remote
```

Expected output includes a temporary password. Use it once to sign in, then complete forced password change.

### Owner password recovery (production/remote D1)

```bash
npm run auth:reset-owner-password -- --username <owner_username> --confirm --remote
```

This rotates the owner password to a new temporary value and revokes existing sessions for that owner.

### Local reset for clean-room testing

```bash
npm run auth:reset-local -- --username <owner_username>
```

This wipes local auth tables and reseeds one owner with a temporary password.

## Canonical fixtures

- Live route fixture: `public/mock/snapshots/live-2026-10-04T18-41-34Z.json` (prod capture, NFL mid-slate plus golf; see `public/mock/PRODUCER_FIXTURE.md`). The Live route tests (`src/test/liveHarness.tsx`) load it by default; edge cases are variants derived in-test, and hand-built VIPs (`setVips`) are used only for cases it lacks, each with a one-line reason.
- Mock-bundle fixture: `public/mock/snapshots/live-2026-10-03T20-48-31Z.json` (cfb, golf, mlb). In mock mode, `public/mock/latest.json` and `public/mock/manifest/2026-10-03.json` point to it, and the landing, history, sport, app-shell, auth, admin and health tests run on it because they need cfb and mlb, which the Live route fixture lacks. Its remaining users are listed in `public/mock/PRODUCER_FIXTURE.md`.

### Fixture-change guardrails

- Keep fixture names contract-oriented (avoid version/date-coupled names for the canonical baseline).
- Keep variant fixtures as minimal deltas from the canonical baseline; do not fork unrelated fields.
- Do not add compatibility adapters in the UI for fixture drift. If the contract changes, update UI expectations and fixtures directly.
- Preserve section semantics in tests and fixtures:
  - missing object => unavailable placeholder
  - present object with empty rows/list => empty state
- Preserve cashing semantics:
  - `vip_lineups[].payout_cents` presence is source of truth for VIP cashing
  - `standings.rows[].payout_cents` presence implies cashing

## API assumptions

- `GET /api/latest` returns latest metadata plus manifest paths.
- `GET /api/snapshot?path=...` returns snapshot or manifest JSON by path.
- `GET /api/results` returns `results/recent.json` unchanged, or `404` (`results_not_found`) when none is published yet.
- `GET /api/replay?contest_id=...` returns `results/replay/<contest_id>.json` unchanged, or else
  `results/live-replay/<contest_id>.json`, or `404` (`replay_not_found`) when the contest has neither.
- `GET /api/replays` returns `results/replays.json` unchanged, or `404` (`replay_list_not_found`) when none is published yet.
- All five endpoints require an authenticated session cookie.
- Error format for `400/401/404/500`:

```json
{
  "error": {
    "code": "string",
    "message": "string"
  }
}
```

## Snapshot file placement

For API-backed environments, store dashboard data in a single root directory:

```txt
<data-root>/
  latest.json
  manifest/
    YYYY-MM-DD.json
  snapshots/
    <snapshot-file>.json
```

Path mapping rules:

- `latest.json.latest_snapshot_path` must be a root-relative path into `snapshots/`.
- `latest.json.manifest_today_path` and optional `manifest_yesterday_path` must be root-relative paths into `manifest/`.
- Manifest entries `snapshots[].path` must be root-relative paths into `snapshots/`.
- `GET /api/snapshot?path=...` should read `<data-root>/<path>` (with standard path traversal protections).

Example:

- `latest_snapshot_path = "snapshots/live-2026-10-03T20-48-31Z.json"`
- `manifest_today_path = "manifest/2026-10-03.json"`
- manifest entry `path = "snapshots/live-2026-10-03T20-48-31Z.json"`

For dev mock mode, this same shape lives under `public/mock`:

- `public/mock/latest.json`
- `public/mock/manifest/YYYY-MM-DD.json`
- `public/mock/snapshots/*.json`
- `public/mock/results/recent.json` (served for `/api/results`)
- `public/mock/results/replay/<contest_id>.json` (served for `/api/replay`)
- `public/mock/results/replays.json` (served for `/api/replays`)

## R2 data publish (remote)

Upload the dashboard data root to the remote bucket with `--remote`:

```bash
ROOT=/tmp/dashboard-data
BUCKET=dk-dashboard-data

find "$ROOT" -type f -name '*.json' | while read -r f; do
  key="${f#$ROOT/}"
  npx wrangler r2 object put "$BUCKET/$key" \
    --file "$f" \
    --content-type application/json \
    --remote
done
```

Notes:

- `--remote` is required to publish to the actual Cloudflare bucket.
- Wrangler must have `CLOUDFLARE_API_TOKEN` set in non-interactive environments.

## Producer contract sync

The producer's schema and golden envelopes are pinned at a `relomy/dk_results` commit in
`contract/producer-pin.json` (see `docs/adr/0005-dashboard-verifies-itself-against-the-producer-contract.md`).

- Take a producer version by hand: `npm run contract:sync -- <full commit sha>`, then `npm test` and `npm run build`.
- `.github/workflows/producer-bump.yml` runs daily and on manual dispatch. When producer `main` is ahead of the
  pin it syncs, force-pushes `bump/producer-contract`, and opens or updates the one bump PR. It uses a
  fine-grained personal access token for the push and PR so the normal `CI Build` checks start automatically.
- A bump PR whose only changed file is `contract/producer-pin.json` merges itself: the `merge-pin-bump` job in
  `.github/workflows/ci-build.yml` squash-merges it once every check on its head commit has passed. Any other
  change, or a failed or missing check, leaves the PR open for a person. A hand-opened PR from
  `bump/producer-contract` qualifies too. To hold a bump, close the PR before its checks finish; to turn
  auto-merge off, delete the job.
- Store the token as the Actions secret `PRODUCER_BUMP_TOKEN`. Scope it to this repository with **Contents**
  and **Pull requests** read/write access (the merge uses it too). Replace the secret when the token is rotated.
- The replay file's schema and goldens (`contract/replay.schema.json`, `contract/replay-goldens/`, generating
  `src/lib/generated/replay.ts`) are taken the same way, and skipped at a commit that has no replay schema.
- The goldens are listed through the GitHub contents API. In CI the sync sends `GITHUB_TOKEN`, because anonymous
  requests share a 60-an-hour limit per runner IP; locally it runs anonymously. Transient 429 and 5xx
  responses are retried. If a run still fails, rerun it with `workflow_dispatch`.

## Validation checklist

Before release:

1. `npm test -- --run`
2. `npm run build`
3. Verify key flows manually:
   - first owner bootstrap and login
   - login and logout
   - forced password change flow
   - owner admin user operations and owner-safety constraints
   - `/` landing redirect to a Live view
   - `/live/:sport` load (primary contest resolution + VIP/ownership/train/standings section states)
   - `/history` list + timestamp route
   - `/health` status visibility

## Snapshot v3 cutover

- Production contract assumes canonical `schema_version: 3` snapshot artifacts only.
- No UI compatibility layer should be added for older snapshot shapes.
- Mock baseline is:
  - `public/mock/snapshots/live-2026-10-03T20-48-31Z.json`

Release gate:

1. `GET /api/latest` returns a `latest_snapshot_path` under `snapshots/`
2. `GET /api/snapshot?path=<latest_snapshot_path>` returns a valid v3 envelope
3. manifest entry path(s) resolve through `/api/snapshot?path=...`
4. `/`, `/live/:sport`, `/contests`, `/history`, and `/health` all load against the published artifact set

## Rollback triggers

Rollback immediately if:

- `/api/latest` points to a missing snapshot path
- `/api/snapshot?path=...` returns `404` for current latest or manifest path
- `/` or `/live/:sport` fails to render against the latest published snapshot
- history timestamp resolution fails because manifest pathing is wrong
- a published snapshot is not a valid v3 envelope

## Rollback procedure

Dashboard rollback is data-first:

1. Repoint `latest.json` and the current manifest entry to the last known good snapshot artifact from `dk_results`.
2. Republish the data root to R2.
3. Re-run API smoke checks:
   - `/api/latest`
   - `/api/snapshot?path=manifest/YYYY-MM-DD.json`
   - `/api/snapshot?path=snapshots/<latest>.json`
4. Verify `/` and `/live/:sport` in the deployed app.

If the regression is code, revert the dashboard cutover commit(s), redeploy Pages, and repeat the API/UI smoke checks.

## Operational troubleshooting

- 401/403 errors across routes:
  - likely missing/expired session; log in again.
- `500 server_misconfigured` on auth/session routes:
  - verify `SESSION_PEPPER` is configured in Pages environment.
- History list empty:
  - check `manifest_today_path` from `/api/latest`.
- Snapshot not found for history timestamp:
  - ensure matching `snapshot_at` exists in the UTC-day manifest.
- Stale/error sports:
  - use `Health` view for `updated_at` and error diagnostics.
- Live route shows "Primary contest is not configured":
  - exporter snapshot is missing `sports[sport].primary_contest` for that sport.
- Live route shows "Primary contest data is missing":
  - `primary_contest` exists but no contest in `sports[sport].contests` matches `is_primary`/key/id.

## API smoke checks

Verify deployed endpoints after data publish:

```bash
PAGES_DOMAIN="https://<your-pages-domain>"
COOKIE_JAR="/tmp/dk-dashboard-cookies.txt"

# 1) Bootstrap CSRF + cookie jar
CSRF_TOKEN=$(curl -sS -c "$COOKIE_JAR" "$PAGES_DOMAIN/api/auth/csrf" | jq -r '.csrf_token')

# 2) Login (sets session cookie)
curl -sS -b "$COOKIE_JAR" -c "$COOKIE_JAR" \
  -H "content-type: application/json" \
  -H "x-csrf-token: $CSRF_TOKEN" \
  -X POST "$PAGES_DOMAIN/api/auth/login" \
  --data "{\"username\":\"<username>\",\"password\":\"<password>\",\"csrf_token\":\"$CSRF_TOKEN\"}"

# 3) Authenticated data endpoints
curl -sS -b "$COOKIE_JAR" "$PAGES_DOMAIN/api/latest"
curl -sS -b "$COOKIE_JAR" "$PAGES_DOMAIN/api/snapshot?path=manifest/YYYY-MM-DD.json"
curl -sS -b "$COOKIE_JAR" "$PAGES_DOMAIN/api/snapshot?path=snapshots/<latest>.json"
```
