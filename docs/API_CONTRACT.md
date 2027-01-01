# API Contract

This dashboard is a static SPA and reads data from HTTP endpoints only.

## Authentication

- `/api/latest`, `/api/snapshot`, `/api/results`, `/api/replay` and `/api/replays` require an authenticated session cookie.
- Session auth is established through `/api/auth/*` endpoints (`csrf`, `methods`, `login`, `access`, `me`, `logout`, `change-password`); `/api/account/draftkings-username` reads and sets the signed-in user's own DraftKings username.
- `401`/`403` should be treated as unauthenticated/expired session.

## `GET /api/results`

Returns `results/recent.json` unchanged: the primary contests finished in the last 30 days, with every entry. `404` (`results_not_found`) means no results have been published yet; the dashboard shows that as an empty state, not an error. dk_results owns the format (`docs/snapshot-schema/recent-results.md` in that repo). The dashboard reads `schema_version` (only `1`; any other is a load error) and `contests[]` with `contest_id`, `sport`, `name`, `start_time`, `paid_places` (integer or null) and `entries[]` of `name`, `rank`, `points` and `payout_cents`. A rank at or above `paid_places` is cashed; it is never worked out from payouts. A null `paid_places` hides the cash line, the tint, the distance and the paid places. It shows a null `start_time`, `points` or `payout_cents` as a dash, and drops a contest or entry missing any other field.

## `GET /api/replays`

Returns `results/replays.json` unchanged: every contest that has a replay. `404` (`replay_list_not_found`) means there is no list yet, and the Contests page shows what the other sources give; any other failure makes it say the replays could not be loaded. dk_results owns the format (version 1, relomy/dk_results#498). The dashboard reads it in `src/lib/replayList.ts`: `schema_version` (only `1`) and `replays[]` with `contest_id` (digits), `sport` (the snapshot's sport key), `contest_name`, `start_time`, `ends_final`, `expires_at` and `vips[].margin` (points from the cash line, or null). Items past `expires_at` are hidden.

## `GET /api/replay?contest_id=...`

Returns `results/replay/<contest_id>.json` (the finished file) unchanged, or else `results/live-replay/<contest_id>.json`
(the live file). `contest_id` must be 1 to 20 digits (`400`, `invalid_contest_id`). `404` (`replay_not_found`) means the
contest has neither; the dashboard shows that as an empty state. dk_results owns the format (version 1,
relomy/dk_results#493). The dashboard reads it in `src/lib/replay.ts`: a `schema_version` other than `1`, or a per-step
array whose length differs from `steps`, is a load error. It hatches only the stretches marked `steps[].gap_before`, and
calls nothing final unless `ends_final` is true.

The live file (relomy/dk_results#495) is version 1 with `live: true`, which a finished file never has; the field is not
in the published schema. A contest is running while `live` is true, `ends_final` is false and the last step is under 12
minutes old. The dashboard refetches every minute while running, every 5 minutes after that, and stops once the last
step is over an hour old. While the contest is live, Live and Shifts go on asking every 5 minutes, whether there is no
file yet or its last step is that old, so their way into the replay returns after an outage. A finished file is not
refetched.

## `GET /api/latest`

Returns metadata for the current snapshot and history manifests.

### Required fields

- `latest_snapshot_path` (string)
- `snapshot_at` (UTC ISO string)
- `generated_at` (UTC ISO string)
- `available_sports` (string[])
- `manifest_today_path` (string)

### Optional fields

- `manifest_yesterday_path` (string)

### Example

```json
{
  "latest_snapshot_path": "snapshots/live-2026-10-03T20-48-31Z.json",
  "snapshot_at": "2026-10-03T20:48:31Z",
  "generated_at": "2026-10-03T20:48:31Z",
  "available_sports": ["cfb", "golf", "mlb"],
  "manifest_today_path": "manifest/2026-10-03.json",
  "manifest_yesterday_path": "manifest/2026-10-02.json"
}
```

## `GET /api/snapshot?path=...`

Returns JSON at the requested storage path. The path may reference either a full snapshot or a manifest.

### Common paths

- Snapshot: `snapshots/live-2026-10-03T20-48-31Z.json`
- Manifest: `manifest/2026-10-03.json`

### Notes

- The app treats timestamps as UTC in transport.
- Historical deep links use timestamp routes and are resolved via UTC-day manifests.

### Dashboard Contract Fixture Lock (Stage 0)

- Dashboard runtime/fixture contract is the snapshot envelope shape (`schema_version`, `snapshot_at`, `generated_at`, `sports[...]`).
- Contract fixtures for tests should come from `export_snapshot`/`export_fixture` envelope outputs.
- Legacy/raw payloads (for example `db_main --snapshot-out` root `contest`/`selection` shape) are out of scope for dashboard contract gating.

## Snapshot contract additions for `/live/:sport`

The selected contest is explicitly identified per sport:

- `sports[sport].primary_contest.contest_id`
- `sports[sport].primary_contest.contest_key`
- `sports[sport].primary_contest.selection_reason`
- `sports[sport].primary_contest.selected_at`

Contest-scoped live payload is expected on the selected contest:

- `contest.is_primary` set to `true`
- `contest.live_metrics.cash_line.cutoff_type`
- `vip_lineup.live.cash_line_delta_points` aligned to that cutoff definition
- `vip_lineup.slots[].player_name` (name-only slots in order)
- `contest.ownership_watchlist.ownership_remaining_total_pct`
- `contest.ownership_watchlist.top_n_default`
- `contest.train_clusters[]` (bare array; `cluster_rule`, `user_count`, `rank`, `points`, `pmr`, `lineup_signature`, optional `lineup` of `slot`, `is_locked`, `player_name`, `player_key`, `salary`, preferred over the signature)
- `contest.standings[]` (bare array; `payout_cents` presence implies cashing when no metrics-derived status is available)
- vip cashing semantics (authoritative): derive from `contest.metrics.distance_to_cash.per_vip` when present; fallback to `payout_cents` presence only when metrics are unavailable

Section presence rules:

- Missing object (`ownership_watchlist`, `train_clusters`, `standings`) => unavailable placeholder.
- Present object with empty arrays => empty state (not unavailable).

## Error behavior expectations

- `401`/`403`: unauthenticated/expired session (no retries).
- Other non-2xx: request error.
- Timeouts/network failures: retryable transient errors.
