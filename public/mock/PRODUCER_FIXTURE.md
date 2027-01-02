# Producer fixture provenance

These files were emitted by the real producer, not hand-written. Refresh them when the feed shape
changes (for example when relomy/dk_results#156 adds metrics).

| Fixture                                    | R2 key (bucket `dk-dashboard-data`)        |
| ------------------------------------------ | ------------------------------------------ |
| `snapshots/live-2026-10-06T04-21-19Z.json` | `snapshots/live-2026-10-06T04-21-19Z.json` |
| `snapshots/live-2026-10-04T18-41-34Z.json` | `snapshots/live-2026-10-04T18-41-34Z.json` |
| `snapshots/live-2026-10-03T20-48-31Z.json` | `snapshots/live-2026-10-03T20-48-31Z.json` |
| `manifest/2026-10-03.json`                 | `manifest/2026-10-03.json`                 |

## Refreshing a fixture

```sh
npm run fixture:refresh -- snapshots/live-<timestamp>.json
```

The command reads the key from R2 read-only (`wrangler r2 object get --remote`) with the operator's
Cloudflare login (or, in CI, the R2 access key and account ID), applies the trimming rules below, and
writes `contract/prod-fixtures/<key>`. When the login is missing it prints the command to run
(`npx wrangler login`). Record the snapshot key, producer commit, pull date and the row counts it prints
in a section below.

## Prod fixtures from a failing prod check

`contract/prod-fixtures/snapshots/` holds the snapshots the **Prod Check** workflow captured. It sits
outside `public/`, so the site build never ships it, and the mock bundle and route tests don't read it.
The contract suite reads every file in it as an input (`src/lib/__tests__/liveContract.test.ts`), with
the files above and the goldens.

When a dispatched run ends with outcome `dashboard` (an invariant fails, or an unread path isn't
allowlisted), the workflow runs the fixture refresh for the checked snapshot and opens a draft PR that adds the trimmed
snapshot, with the report in the PR body. The draft is red by design: fix the dashboard on it, or close it
if the cause is a producer bug. A passing run opens nothing. The trimming rules below apply unchanged. The
PR body is the provenance for such a capture; record the producer commit in a section here when you
merge it. The files above are hand-picked and stay in `public/mock/snapshots/`.

## Trimming rules

Snapshots are trimmed only by dropping array elements; no field is renamed, reshaped, reformatted
or added. Kept elements are copied byte for byte, so key order and the producer's JSON formatting
(including floats such as `94.0`) match the original. Only two arrays are trimmed:

- `contests[].standings` keeps the first 25 rows, every tracked VIP's row (`is_vip`, or named by
  `vip_lineups`), every row `ownership_watchlist.entries` references, the last cashing row and the
  first row below it, and then every row tied on rank with a kept row.
- `players` keeps every player a contest references (any `player_key` or `player_name`, including
  VIP lineups and metrics, and every name in a `train_clusters[].lineup_signature`; names match after
  trimming whitespace) plus the 25 most owned.
- Every other array, including `train_clusters`, `vip_lineups` and all metrics, is complete.

## `snapshots/live-2026-10-06T04-21-19Z.json`

NFL Showdown, Monday night (ATL @ NO), captured for the unread-field detector's empty-list case and as
the first Showdown sample (relomy/dk_dashboard#49).

- Producer: `dk_results` production feed `snapshot_feed.py`.
- Producer commit: `6ae728d8062629852789c3ded7e6f663ca68fdf9` (relomy/dk_results#193), the producer's `main` at snapshot time. As above,
  the deployed revision is not recorded in the snapshot.
- Pulled read-only from R2 on 2026-10-07 with `npm run fixture:refresh`.
- `nflshowdown` is the only feed; there is no classic `nfl` feed in this snapshot. One contest: 459
  entries, 200 paid, cash line at rank 184 (99.01 points), 37 trains, three VIPs (ranks 337, 184 and 184) with standings rows, and every VIP showing 0% ownership remaining and 0 PMR.
- `metrics.non_cashing.top_remaining_players` is `[]`: the producer lists only players with a game
  left, and none is. The detector reports an empty array as a leaf, so the allowlist names that path
  itself as well as the list's rows (`src/lib/liveUnreadAllowlist.json`).

| Array                                      | Rows      |
| ------------------------------------------ | --------- |
| `sports.nflshowdown.contests[0].standings` | 459 → 232 |
| `sports.nflshowdown.players`               | 56 → 27   |

## `snapshots/live-2026-10-04T18-41-34Z.json`

NFL mid-slate plus golf, captured for relomy/dk_dashboard#37.

- Producer: `dk_results` production feed `snapshot_feed.py`.
- Producer commit: `527b3d06a75b280154c707cfc730a0c4af170634` (relomy/dk_results#177), the producer's
  `main` at snapshot time. The feed runs on an external scheduler, so the deployed revision is not
  recorded in the snapshot; the snapshot carries #177's locked-slot and `is_partial` fields.
- Pulled read-only from R2 on 2026-10-04 with `npm run fixture:refresh`.
- `nfl`: six VIPs ranked 511–1014 (as strings), all below the 500-row standings cut, so none has a
  standings row; locked slots (`is_locked`, no `player_key`); padded DST names (`"Rams "`, `"Jets "`);
  tied scores inside the cash line (ranks 12, 24, 183, 244 and 400); full metrics including
  `threat.vip_vs_field_leverage` and `threat.top_swing_players`.
- `golf`: two VIPs (ranks 72 and 78) with standings rows; no ownership watchlist.

| Array                               | Rows     |
| ----------------------------------- | -------- |
| `sports.golf.contests[0].standings` | 114 → 29 |
| `sports.golf.players`               | 124 → 27 |
| `sports.nfl.contests[0].standings`  | 500 → 52 |
| `sports.nfl.players`                | 629 → 45 |

## `snapshots/live-2026-10-03T20-48-31Z.json` (older)

The Live route tests (`src/test/live-*.test.tsx`, harness `src/test/liveHarness.tsx`) and the
Sport/Live pool test run on the 2026-10-04 fixture above. This one has zero VIP lineups and almost no
metrics, and is kept only where a test needs a sport the newer one lacks (`cfb`, `mlb`) or the mock
bundle that points at it:

- The mock bundle (`latest.json`, `manifest/2026-10-03.json`, the default snapshot path in
  `src/lib/env.ts`) and the tests that read it through `/mock/*`: landing (which routes to the `mlb`
  Live view), sport, history, app shell, auth routing, admin users and health. The 2026-10-04 capture
  has no manifest and no `cfb` or `mlb`.
- `src/lib/__tests__/liveModel.test.ts`: the Live model's unit tests, whose edge cases hand-build VIP
  rows over `cfb` and use `mlb` as the sport with no `metrics`. Real-data checks of the model live in
  `src/lib/__tests__/liveContract.test.ts`, which runs on every fixture here.
- The fixture shape tests (`src/test/fixtures-v3.test.ts`, `src/lib/__tests__/fixtures.test.ts`).

- Producer: `dk_results` production feed `snapshot_feed.py` (not `export_fixture.py`).
- Producer commit: `a04055d1ee51562dcee36bf9dfaf0e6d8ff3e88d`.
- Pulled read-only from R2 on 2026-10-03 with `wrangler r2 object get --remote`.
- Sports: `cfb`, `golf`, `mlb`. Contains locked lineup slots (`mlb` train clusters).
- The manifest is unmodified. It also lists `snapshots/live-2026-10-03T18-57-07Z.json`, which is not
  committed.
- Trimmed by hand before the refresh command existed: standings keep the first 25 rows plus every
  watchlist row; players keep every train-signature player plus the 25 most owned.

| Array                   | cfb      | golf     | mlb      |
| ----------------------- | -------- | -------- | -------- |
| `contests[0].standings` | 229 → 35 | 114 → 29 | 151 → 35 |
| `players`               | 867 → 34 | 124 → 26 | 359 → 27 |

The draft PR is opened with the workflow's `GITHUB_TOKEN`, so the repository setting "Allow GitHub Actions to
create and approve pull requests" must be on, and GitHub runs no CI on it until the first push to its branch.

## `snapshots/live-mock-nfl-live-card.json`

Not a producer capture. A copy of `contract/goldens/nfl_mid_slate.json` where one WR is renamed
"Equanimeous St. Brown" (a long name) and four players are `In Progress` with a `matchup`, `time_remaining_minutes`,
`stats_text` and points, so a reviewer can see a live card at narrow widths (relomy/dk_dashboard#255).
No prod snapshot carries a clock or stat line yet. Do not refresh it with `fixture:refresh`.

## `snapshots/live-mock-showdown-vip-captains.json`

Not a producer capture. A hand-made copy of `live-mock-nba-showdown-captain.json` with five VIPs under made-up names
in place of its two, so a reviewer can see the Players page's Captain outline: a split player, a player only captains
have, and more than four VIPs on one player (relomy/dk_dashboard#405). Its players carry hand-made
`captain_ownership_pct` figures, one player without it (relomy/dk_dashboard#404). Do not refresh it with `fixture:refresh`.

## `snapshots/live-mock-nba-showdown-captain.json`

Not a producer capture. A copy of `contract/goldens/nba_showdown.json` from before the golden gained
`captain_ownership_pct`, so it also shows an older Showdown snapshot (relomy/dk_dashboard#404). In it a Showdown Captain's
lineup row carries 1.5x the Flex price the pool holds (Victor Wembanyama is $16,500 in the row and $11,000 in the pool),
so a reviewer can see the Captain's own price on a lineup card (relomy/dk_dashboard#309). The real NFL Showdown capture
above has the Flex price in its CPT rows. Its `train_clusters` are hand-made, not from the golden: two trains with the
structured `lineup` of relomy/dk_results#524, one with a hidden slot, so a reviewer can see a Captain in a train
(relomy/dk_dashboard#384). Do not refresh it with `fixture:refresh`.

## `snapshots/live-mock-nfl-games.json`

Not a producer capture. A copy of `snapshots/live-mock-nfl-live-card.json` with an invented `games[]` (live with and
without minutes left, upcoming today and the next day, unknown and final), matchups and game statuses to match it, and
one VIP renamed, for the game strip (relomy/dk_dashboard#278). Do not refresh it with `fixture:refresh`.

## `snapshots/live-mock-nfl-completed.json`

Not a producer capture. A copy of `snapshots/live-mock-nfl-games.json` with the primary contest `completed`, for the
Shifts Summary's final standings (relomy/dk_dashboard#358). Do not refresh it with `fixture:refresh`.

## `snapshots/live-mock-nfl-biggest-miss.json`

Not a producer capture. A copy of `snapshots/live-mock-nfl-completed.json` where Saquon Barkley, whom no VIP has, has a
finished game and 13.9 points, so the phone's Players headline names a "Biggest miss" (relomy/dk_dashboard#403). Do not
refresh it with `fixture:refresh`.

## `snapshots/live-mock-my-lineup.json`

Not a producer capture. A copy of `snapshots/live-mock-nfl-live-card.json` where two VIP lineups are renamed to the mock
user's name, `mock` (rank 8) and `mock (2/2)` (rank 10), in a live primary contest, so Home opens the VIPs view focused on
the better one (relomy/dk_dashboard#310). Do not refresh it with `fixture:refresh`.

## `snapshots/live-mock-crowd.json`, `live-mock-crowd-top500.json` and `live-mock-crowd-outliers.json`

Not producer captures. `node --import tsx scripts/fixtures/make-crowd-fixture.ts` writes all three from
`snapshots/live-mock-nfl-live-card.json` with invented names and a seeded generator, for the crowd at the cash line
(relomy/dk_dashboard#326). The first has every row of a 500-entry contest; the second has the top 500 of 4,900, with two
VIPs ranked below them. The third is the first's 500 entries with three scores far above the rest, one of them a VIP's,
and six more VIPs, one of them high but within the zoom, for the phone's crowd zoom and scrolling VIP tabs (relomy/dk_dashboard#372). Do not refresh them with `fixture:refresh`.

## `results/recent.json`

Not a producer capture: a hand-made, small stand-in for dk_results' `results/recent.json` (finished contests of the last
30 days, with every entry's name, rank, points and payout). Mock mode serves it for `/api/results`, so Contests and
its final-standings page work without the real bucket.
`node --import tsx scripts/fixtures/make-results-fixture.ts` writes the large-field contests below into it, with invented
names, and leaves the small hand-made ones (`mock-*`) as they are. The mock user is named `mock`; the `mock-nfl-1` contest has two spellings
of that name, one with a null payout, and five entries tied at rank 5, so a folded tie shows in mock mode.
The NBA contest has a null `start_time` and a null `paid_places`, so the "Date unknown" group and a contest with no cash line show in mock mode.

## `results/replay/<contest_id>.json`

Not producer captures. `node --import tsx scripts/fixtures/make-replay-fixture.ts` writes them all from a seeded
generator with invented VIP and player names, in the format of relomy/dk_results#493, version 1
(relomy/dk_dashboard#354). Open them at `/my-contests/<contest_id>/replay` in mock mode.

- `900000001`: a full Sunday with 3 VIPs (one crosses the cash line, one stays above it, one never reaches it), and
  players hidden until their games lock.
- `900000002`: the same slate with 10 VIPs, two of whose lines run close together.
- `900000003`: stops before the contest ends, misses snapshots from 2:30 to 3:05 New York time, has no entry count, and
  ends with the first VIP level with the cash line.
- `900000006`: a golf contest over four days, so its times carry the weekday.
- `900000007`: no VIPs, so nothing links to it.
- `900000008`: starts 25 minutes after the contest.
- `300400`: a live file (`live: true`) with 3 VIPs for the contest in `snapshots/live-mock-crowd.json`, last step
  2026-10-04T21:40Z.
- `900000004`: a live file with 10 VIPs, last step 2026-12-20T22:40Z.
- `900000005`: a live file that ended before its finished file was published.

`300400` and `900000004` read as running only when the browser's clock is within 12 minutes after their last step (fake
it, for example with Playwright's clock); otherwise the page says updates stopped. To see Live's "The contest so far" row,
also run with `VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-crowd.json`. Mock mode reads
`results/replay/` only; the fallback to `results/live-replay/` is in the Pages Function.

`results/recent.json` lists `900000001` to `900000003` and `900000006` to `900000009`, each with 344 entries, 150 of them
paid, so their pages under `/my-contests/<contest_id>` show each state:

- `900000001`: cashed, close to the line.
- `900000008`: missed, close to the line.
- `900000002`: cashed by 40 points.
- `900000003`: missed by 40 points.
- `900000006`: three entries by `mock`, on golf-sized scores.
- `900000007`: payouts that differ by rank, and no Replay control (its replay has no VIPs).
- `900000009`: no entry of `mock`'s.

Three entries in each are named after the replays' VIPs, so they are marked where there is a replay. Live's Final row has one with `snapshots/live-mock-nfl-completed.json` (contest `300400`).

Do not refresh them with `fixture:refresh`.

## `snapshots/live-mock-phone-sports.json`

Not a producer capture. Six sports built from `snapshots/live-mock-nfl-games.json` with invented games and clocks, for
the phone top bar, sport sheet and slate progress line (relomy/dk_dashboard#372): a one-game Showdown with a clock, a
multi-game NBA slate with and without clocks, MLB, golf without games, a finished NFL and an upcoming CFB. The players
and contests repeat across sports. Do not refresh it with `fixture:refresh`. Load it with
`VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-phone-sports.json npm run dev`.

## `results/replays.json`

Not a producer capture: the list of replays the Contests page reads in mock mode (`/api/replays`), in the format of
relomy/dk_results#498, version 1. Each item's VIPs and margins are taken from the last step of the matching
`results/replay/<contest_id>.json`. Some start times and names are changed, so the list has several days and two long
names that differ only at the end.

## `snapshots/live-mock-upcoming.json`

Not a producer capture: `contract/goldens/upcoming_beside_final.json` with the upcoming contest's `start_time` moved to
2030, so it stays upcoming. Load it with
`VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-upcoming.json npm run dev`.

## `snapshots/live-mock-contests-upcoming.json`

Not a producer capture: `snapshots/live-mock-upcoming.json` with its final moved to the
night before and given two VIPs, a running Showdown copied from the same contest and six
invented upcoming contests, one for each row of the Contests page: VIPs listed, an incomplete list, an incomplete list with
no names, none entered, never checked, and started with no scores. A seventh, in `sports`, has no start time. Its times are fixed around 2027-01-01T18:44Z, so move `snapshot_at` and each `start_time` to around
now before viewing it. Load it with
`VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-contests-upcoming.json npm run dev`.

## `snapshots/live-mock-golf.json`

Not a producer capture: a copy of `contract/goldens/golf.json`, which carries `draftkings_sport`. The golf captures
above predate the field, so `/live/golf` shows them without golf columns (relomy/dk_dashboard#225). Load it with
`VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-golf.json npm run dev`.

## `snapshots/live-mock-nfl-slates.json`

Not a producer capture. A Sunday with five sports built from `snapshots/live-mock-phone-sports.json`: NFL live, NFL Early
finished, NFL Afternoon live, NFL Showdown upcoming and NBA live, for the Early and Afternoon slates
(relomy/dk_dashboard#401). The players repeat across sports. Load it with
`VITE_USE_MOCK=true VITE_MOCK_SNAPSHOT_ONLY=true VITE_MOCK_SNAPSHOT_PATH=snapshots/live-mock-nfl-slates.json npm run dev`.
