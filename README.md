# dk-dashboard

Static React dashboard for viewing DraftKings snapshot data from `dk_results`.

## Key routes

- `/`: landing view; opens the VIPs view on your own lineup in a live primary contest (matched on your DraftKings username; the last-viewed sport first, then tab order, the best-ranked lineup). Otherwise it opens Live for the first sport with a live primary contest, then the sport whose primary contest completed last, then the last-viewed sport, then the first available sport. `/latest` redirects here.
- `/live/:sport`: single-sport, primary-contest sweat page (VIP board, ownership remaining, train finder, secondary standings).
- `/contests`: running, upcoming and finished contests across sports ("Contests" in the user menu), filtered by `?sport=`. `/sport/:sport` and `/my-contests` redirect here.
- `/history` and `/history/:timestamp`: manifest-driven history list and snapshot deep links.
- `/health`: freshness and error diagnostics.
- `/settings`: account info + local profile management.

## Local dev

1. `npm i`
2. `npm run dev`

## Mock mode

Use mock fixtures in `public/mock` during local development:

```bash
VITE_USE_MOCK=true npm run dev
```

Notes:

- Mock mode is dev-only.
- Optional API base override is available for dev/preview: `VITE_API_BASE_URL`.
- Optional snapshot-only helper is available for real-data validation without manifests:
  `VITE_MOCK_SNAPSHOT_ONLY=true` and optional `VITE_MOCK_SNAPSHOT_PATH=snapshots/live-2026-10-03T20-48-31Z.json`.
  In this mode, `/api/latest` is synthesized locally and History is disabled with `History requires manifest files.`.
- To check the lineup rows at narrow widths, use the synthetic live-card snapshot: in-progress players with a game clock, points and a stat line, and the long name "Equanimeous St. Brown". It is derived from the `nfl_mid_slate` golden, not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-nfl-live-card.json npm run dev`,
  then open `/live/nfl?view=vips&vip=e08`.
- To check the phone's crowd zoom and scrolling VIP tabs, use the synthetic snapshot with a few scores far above the
  rest. It is not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-crowd-outliers.json npm run dev`,
  then open `/live/nfl?view=vips` at a phone width.
- To check a Showdown Captain's own price on a lineup row, use the synthetic Showdown snapshot: the Captain's lineup row carries 1.5x the Flex price the pool holds. It is a copy of the `nba_showdown` golden from before it gained `captain_ownership_pct`, not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-nba-showdown-captain.json npm run dev`,
  then open `/live/nbashowdown?view=vips` and open Victor Wembanyama's row.
- To check which VIPs captained a player, and captain ownership, use the synthetic Showdown snapshot with five VIPs and different Captains. It is not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-showdown-vip-captains.json npm run dev`,
  then open `/live/nbashowdown?view=players`.
- To check that Home opens on the user's own lineup, use the synthetic snapshot whose VIP lineups are named for the mock user. It is not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-my-lineup.json npm run dev`,
  then open `/`; it lands on `/live/nfl?view=vips&vip=e08`. Home treats a snapshot that old as stale, so set the browser clock to just after its `snapshot_at` (2026-10-04T12:00Z) to see the redirect.
- To check the game strip and its filter, use the synthetic snapshot with `games[]` in every state. It is not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-nfl-games.json npm run dev`,
  then open `/live/nfl`.
- To check the Today and Last night tabs, use the synthetic snapshot with an upcoming contest beside a final. It is not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-upcoming.json npm run dev`,
  then open `/live/nba?contest=300700`. Its start is far off; change `upcoming_contests.nba.start_time` to a minute or two ahead for the countdown, or to just past for the wait for first scores.
- To check the Contests page's upcoming rows, use the synthetic snapshot with one for each case. It is not a producer capture:
  `VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-contests-upcoming.json npm run dev`,
  then open `/contests`. Its times are fixed around 2027-01-01T18:44Z; move `snapshot_at` and each `start_time` to around now.
- In mock mode, auth backend calls are bypassed and the app uses a synthetic local `friend` session.

## Authentication model

- Browser access keys are removed.
- App users authenticate with username/password via same-origin auth endpoints and HttpOnly session cookies. They can also sign in with an emailed code through Cloudflare Access when it is configured; it is off by default ([`docs/ACCESS_SIGN_IN.md`](docs/ACCESS_SIGN_IN.md)).
- Required auth endpoints:
  - `GET /api/auth/csrf`
  - `POST /api/auth/login`
  - `GET /api/auth/methods` (which ways of signing in are on)
  - `GET /api/auth/access` (a page the browser visits, not a JSON endpoint; Cloudflare Access guards it)
  - `POST /api/auth/logout`
  - `GET /api/auth/me`
  - `POST /api/auth/change-password`
  - `GET`/`POST /api/account/draftkings-username` (the signed-in user's own DraftKings username; migration `0003` adds its column)
- Session and CSRF checks are enforced on auth/admin/account POST routes.

## Create First Owner Account

Run this once per environment to create the initial owner login.

```bash
# 1) Apply auth migrations
npm run auth:migrate:remote

# 2) Create owner (prints temporary password)
npm run auth:bootstrap-owner -- --username <owner_username> --remote
```

Then:

1. Sign in at your dashboard URL with the printed temporary password.
2. Complete forced password change.
3. Create friend accounts in `/admin/users`.

If an owner already exists and you need recovery:

```bash
npm run auth:reset-owner-password -- --username <owner_username> --confirm --remote
```

## API contract (`/api/latest`, `/api/snapshot`, `/api/results`, `/api/replay`, `/api/replays`)

The app expects same-origin endpoints in production.

### `GET /api/latest`

Returns metadata for the latest snapshot and history manifests.
Expected shape (minimum):

- `latest_snapshot_path` (string)
- `snapshot_at` (UTC ISO string)
- `generated_at` (UTC ISO string)
- `available_sports` (string[])
- `manifest_today_path` (string)
- `manifest_yesterday_path` (optional string)

### `GET /api/snapshot?path=...`

Returns JSON content addressed by `path`, for example:

- snapshot: `snapshots/live-2026-10-03T20-48-31Z.json`
- manifest: `manifest/2026-10-03.json`

### `GET /api/results`

Returns `results/recent.json` unchanged: the primary contests finished in the last 30 days, with every entry's name, rank, points and payout. `404` (`results_not_found`) means none has been published yet.

### `GET /api/replay?contest_id=...`

Returns `results/replay/<contest_id>.json` unchanged, or else the running contest's `results/live-replay/<contest_id>.json`, or `404` (`replay_not_found`) when the contest has neither.

### `GET /api/replays`

Returns `results/replays.json` unchanged: every contest with a replay. `404` (`replay_list_not_found`) means none has been published yet.

Error responses for these endpoints use:

```json
{
  "error": {
    "code": "string",
    "message": "string"
  }
}
```

### Data file placement

The dashboard expects `path` values from `/api/latest` and manifest entries to resolve under one data root:

```txt
<data-root>/
  latest.json
  manifest/
    YYYY-MM-DD.json
  snapshots/
    <snapshot-file>.json
```

- `latest.json.latest_snapshot_path` must match a file under `<data-root>/snapshots`.
- `latest.json.manifest_today_path` and `manifest_yesterday_path` must match files under `<data-root>/manifest`.
- Each manifest entry `snapshots[].path` must point to a real snapshot file under `<data-root>/snapshots`.
- `/api/snapshot?path=...` should treat `path` as a root-relative lookup within this data root.

Auth:

- `/api/latest`, `/api/snapshot`, `/api/results`, `/api/replay` and `/api/replays` require an authenticated session cookie.
- `401`/`403` should be treated as unauthenticated/expired session.

## Cloudflare Pages deploy notes

- Framework: static SPA + Pages Functions (for `/api/*`).
- Build command: `npm run build`
- Output directory: `dist`
- SPA fallback is provided by `public/_redirects`:

```txt
/* /index.html 200
```

Pages Functions runtime requirements:

- R2 binding variable name: `dk_dashboard_data`
- D1 binding variable name: `AUTH_DB`
- Secret: `SESSION_PEPPER` (required)
- Optional: `ALLOWED_ORIGINS` (comma-separated allowlist for state-changing requests)
- Optional: `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`, which together turn on Access sign-in ([`docs/ACCESS_SIGN_IN.md`](docs/ACCESS_SIGN_IN.md))
- Optional legacy key: `DASHBOARD_API_KEY` (not used by app user flows)

Auth posture is fail-closed in deployed environments:

- if `SESSION_PEPPER` is unset/empty, auth/session routes return `500` with `server_misconfigured`.

Ensure same-origin `/api/*` routes are active in production.
