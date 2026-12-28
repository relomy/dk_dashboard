# User Guide

## First-time setup

1. Open the app.
2. Select `Email me a code`, enter your email and type in the code you receive. If that button isn't there, sign in with
   your dashboard username/password.
3. If prompted, change your temporary password before continuing.

## Getting an account

- Accounts are created by an owner user.
- If you do not have credentials, ask the dashboard owner to create your user in `/admin/users`.
- To sign in with an emailed code, give the owner your email. They add it to your user and to the list of emails allowed
  to receive codes.
- Owners are bootstrapped from operations commands; this is not self-service in the UI.

## Main pages

- `Latest`: current snapshot across sports. Use refresh, VIP filter, and drill into sport pages.
- `Live (/live/:sport)`: in-game sweat page for a single sport's primary contest. Prioritizes VIP board + player pool, then ownership/train, with standings kept secondary.
- `Sport`: one sport view with contests grouped by state and player pool search/sort.
- `History`: browsable list of past snapshots from manifest metadata; open a timestamp to view that snapshot. For what changed between snapshots, see the Shifts Timeline below.
- `Shifts (/shifts/:sport)`: the Summary tab shows where each VIP stands against the cash line and what moved since you last looked; the Timeline tab is a log of the sport's primary contest (see below).
- `Health`: snapshot freshness and per-sport status diagnostics.
- `Settings`: manage local profiles used for VIP lineup filtering.

## On a phone

- The top bar names the sport you are looking at, with its game line. `+N` counts the other sports: tap the name for a
  list of them all, or swipe across it to move to the next one. "All contests" is at the foot of the list.
- A dot means a game is on. Stale or failed data is said in words beside the game line.
- The thin line under the bar shows the slate: one segment per game.
- The tabs float at the bottom. They shrink to icons as you scroll down and return as you scroll up.
- The cash line is on the Leverage tab, beside the number of entries below it.

## Live page behavior

- Resolves one contest per sport using `is_primary` first, then `primary_contest` key/id fallback.
- VIP cashing precedence:
  - use `contest.metrics.distance_to_cash.per_vip` row when present
  - fallback to `payout_cents` presence when no metrics row exists
- Missing sections show unavailable placeholders; present but empty sections show empty-state messaging.
- Runtime fixture contract is envelope-only (`schema_version` + `sports[...]` payload); legacy raw shapes are rejected in contract tests.

## Live page views

- Players (default): the player ownership table with game status, ownership, points, value, DraftKings
  hot/cold markers (only when the feed sends `value_icon`) and the VIPs rostering each player.
  On a phone it is a list: the number sorted by is large on each row (ownership for A–Z), and opening a row shows
  salary, projection and pace (golf: its chances) and a button for each VIP who has the player. "Still to play" hides
  without game status or once everything is final, and "On a VIP" before the start.
- Games (only when the snapshot carries two or more): a row under the top bar that swipes sideways on a phone, a "Games"
  list in the left rail from tablets up. Live games come first, then upcoming (start time, with the weekday on another
  day), unknown (matchup only) and final. A live game shows "11m left" when one of its players carries the minutes, else
  "Live". Choosing a game opens Players with only its players, dimming the rest in the ownership panel; choosing it again
  there clears it. When two games are between the same teams, either shows both teams' players and neither shows time left.
- Golf: the Players table's Pos is the leaderboard position, with To Par, Today (the round's score) and Thru (the tee
  time before a golfer starts); it has no Game column. VIP lineup cards show position and thru ("T5 · 14"). A "behind 18m" badge means DataGolf's data is 15 minutes or
  more older than the snapshot. Golfers with no Live golf show blanks, and the view counts them when others have it.
- Golf chances: the Players table adds Cut (only while a cut is in play), Win, Top-5, Top-10 and Top-20, with Top-5 and
  Top-20 on wide screens only (on a phone, open a golfer's row for Today and every chance). "≈" marks a fuzzy Golfer match, a guess; its tooltip (on a phone, the opened row) names the DataGolf
  golfer.
- Golf projected cut: while the feed has a Cut distribution, a "Projected cut" panel replaces the ownership panel. It
  headlines the most likely cut score with its chance, counts the owned golfers on or inside it, and piles them as dots
  on their score to par (brighter when more owned) over columns shaded by each score's chance, with the same "behind"
  badge. Golfers without a score, and withdrawn golfers, are left out. A filter or search dims the other dots.
- VIPs: a panel tinted by where the VIP stands (points above or below the cash line, points, rank, and the crowd:
  every entry as a dot on a score axis, the cash line between those cashing and the rest, your VIPs pinned above their
  entries and the entries tied with the selected one lit; drag or hover to read the rank at a score, tap a pin to switch
  VIP), a link to the Train they share most with, three facts (projection, PMR, average ownership; distance to first
  once final) and the grouped lineup. Golf shows distance to first and holes left. Before the start the panel counts down
  and the facts are the contest's entries, paid places and fee.
- Trains: the same panel and crowd for the Train's lineup, its entries lit, how many players each VIP shares with it, its share of the field, PMR,
  average ownership, the grouped lineup and a few riding entries.
- Lineup cards show each player's matchup from the player pool, unless the pool only repeats the game status there.
- Leverage (the phone's tab, and `?view=leverage` at any width): VIP tabs saying how much chalkier or rarer each is
  than the field, a panel with their ownership left against the field average (every VIP pinned on one bar), three facts
  (entries below cash, their average PMR, the VIP's PMR), swing players grouped into Fade, Have and "Not known yet"
  (a locked slot could hide them) by the share of entries below cash with each, and the entries with the most ownership
  left. Golf, before the start, all final and a feed missing figures say so instead.
- Leverage rail (desktop column on every other view; below the view, in two columns, under 1280px):
  - swing players grouped as on the Leverage view, against the focused VIP (or the focused Train on the Trains view)
  - ownership left: one bar per VIP in their colour, marked at the field average, with how much chalkier or rarer they
    are
  - most ownership left: rank, entry, PMR and ownership left
  - golf, before the start, all final and a feed missing figures show one short note instead
- A snapshot whose `schema_version` is not 3 shows an unsupported-format message (ADR 0002).

## Cash crossings on other pages

- A one-row banner under the top bar says who crossed the cash line: one or two names with `in` or `out`, or for three or more, up to four avatars and a count. A VIP who crossed both ways shows the side they ended on.
- When the contest completes the banner says so instead. Back after 30 minutes or more with nobody across a live cash line, it says `Nobody crossed the cash line in 2 h`.
- Tapping the row opens the Shifts Summary. The `×` dismisses the whole banner; a later crossing brings it back. There is no banner on the Shifts pages.
- The number on the bell in the top bar counts unread cash crossings. Dismissing the banner does not read them; opening the Summary does.
- While a VIP's crossing is unread, their panel in the VIPs view says what happened: `Fell out of cashing since 2:08 PM. Scored 12.30, but the line rose 23.52.`

## Shifts Summary

- One row per VIP on a shared points scale, with the cash line as a fixed amber mark. A ring is where the VIP was, a dot is where they are now; green means cashing and rose means not. Level with the line counts as cashing.
- Each row shows the VIP's points to cash. A VIP who crossed the cash line says why: what they scored and what the line did over the same stretch (`Fell out. Scored 12.30, but the line rose 23.52`). Other rows show points scored and rank.
- Crossings come first, then the biggest moves in points to cash. A VIP with nothing new comes last and reads `No change`.
- The heading says when the comparison starts and how far the cash line has moved since.
- Tap a row on a phone to see the players who scored, newly revealed players and the stats line. On a wider screen they sit in a panel beside the rows.
- Opening the Summary marks everything as seen, which clears the banner and the count in the top bar. The rows keep comparing from where you were before you opened it, and keep updating, until you leave the Shifts page. Switching to the Timeline and back keeps them; reloading counts as leaving. So does coming back to a Shifts page left in a hidden tab for 10 minutes or more: the rows, and the Timeline divider, restart from the last moment you could see the Summary. A shorter absence keeps them.
- Anything that arrives while the tab is hidden stays unread until you can see the Summary.
- Coming back to the dashboard within 10 minutes clears only the shifts that have been on screen while the tab was visible, such as a crossing in the banner or the sentence in a VIP panel. The count in the top bar does not count. After a longer absence nothing is cleared by itself.
- Once the contest completes, the page shows final standings.

## Contest replay

`/my-contests/:contestId/replay` plays back how a contest went, and follows it while it is running. A finished contest
has two ways in: the Replay row under its name on its page in My contests, and Replay at the right end of Live's Final
row, whose back link returns to Live. Both are left out when the contest has no replay or one with no VIPs. The way in
while it runs is described [below](#following-a-running-contest).

- The chart draws every VIP's margin over the cash line across the slate, with the cash line at zero. The chosen VIP is
  bold, green above the line and rose below; the others are thin lines in their own colours. Circles mark the chosen
  VIP's turning points and faint rules the game start times.
- The panel above gives the chosen VIP's margin, points and rank at the chosen time. At rest it shows the end of the
  slate with the whole chart lit.
- Choose a time by dragging the chart, tapping a turning point, or with the arrow keys once the chart has focus (Page
  Up and Page Down move further, Home and End go to the start and end). What comes after that time is drawn faint.
- Play takes about 20 seconds for a full Sunday and holds a second on each turning point. It starts only when you ask,
  and dragging or choosing a turning point stops it. With reduced motion it steps from turning point to turning point.
- Below: the share of the slate the VIP spent cashing, their best and worst margin, their turning points, and their
  lineup at the chosen time. A replay that starts more than 12 minutes after the contest says when it starts; once it is no longer running it counts
  the share of the replay instead. A player DraftKings had not revealed yet shows as Locked.
- Switching VIP keeps the time. The VIP and the time are in the address, so a link opens at the same moment.
- A hatched stretch is one with no snapshots: nothing is drawn there. A finished replay is tagged Final. One that stops
  before the contest ended says so and calls nothing final.

### Following a running contest

- While a contest runs, the VIP panel on Live has a row, "The contest so far", with a small line of the chosen VIP's
  margin. It opens the replay on that VIP, and the back link there returns to Live. The row appears only when the contest
  has a replay file that is still being updated; if updates resume after a gap, the row returns within 5 minutes.
- The page is tagged Live and looks for an update every minute. The chart ends at "now", the play button reads "Replay so
  far" with the time of the last update under it, and the share of time cashing is "so far".
- At the end of the chart the page follows each update. If you are looking back it stays on the time you chose (or the
  nearest one, once older steps are thinned out), and "Back to live" returns to the end.
- A dashed line marks when you last looked at Shifts for this contest, and turning points, newest first, are divided
  there. Both are left out if Shifts has nothing for the contest or that time is off the chart. Opening the replay does not
  change what Shifts counts as seen.
- When the last update is 12 minutes old the Live tag goes and the page says when updates stopped; it does not call the
  contest final. It then looks every 5 minutes, and stops once the last update is an hour old. Reload to look again.

## Shifts Timeline

- Open the `Timeline` tab on the Shifts page; it has its own address, `/shifts/:sport/timeline`, so you can reload straight into it.
- Nothing is loaded until you open the tab. Opening fetches the newest 5 snapshots of the day (today's History manifest, topped up from yesterday's when today is short) and shows the newest 4 Steps, newest first.
- Each Step is a card on a vertical rail, timestamped with its snapshot time (shown in your local time). It has one row per VIP that shifted between that snapshot and the one before it: the rank, points and distance-to-cash moves, any cash crossing (with the cash line move that caused it, when the line's move alone explains the crossing) and a collapsed lineup diff you can expand (`Lineup · N of M changed`). A cash line move or a contest state change is listed in its own Step.
- Rows start as your active Profile's VIPs (the VIP filter below). A Profile with no rules follows every VIP.
- The filter bar above the rail is always visible, with no collapsed form. Its strips scroll sideways on a phone. Chips are toggles:
  - VIP: any VIP can be turned on or off. It is left out when your Profile follows a single VIP. It never hides contest-level items (the cash line move, contest state changes and the final standings, which list every VIP with your Profile's VIPs first).
  - Kind: Rank & points, Player events, Cash line, Crossings and Contest state. A kind that is off hides that part of a row.
  - High priority only: shows only cash crossings and contest state changes.
  - Where a row keeps some parts and hides others, a `+N hidden` chip counts the hidden parts and reveals them when tapped. Rows and Steps with nothing left to show disappear. If nothing matches you get "No entries match these filters"; skipped snapshots and their Retry stay on the rail either way.
  - Reset appears in the filter bar only while a filter is off its default. It puts the VIPs back to your Profile, every kind on and High priority only off; Compact stays as it is.
  - The `High` badge on a row shows only while its High part (a cash crossing) is shown.
- Compact shows the same Steps as one short line per change under the Step time, with no per-VIP block or lineup expander. When the contest has completed it adds one line per VIP, such as `Final: You 3rd, cashing`.
- The range meter at the top of the rail shows how many snapshots are loaded out of the cap (`5 of 60 snapshots`) and the progress of a Load more. `Load more` at the tail of the rail adds older Steps; the loaded history ends with a note: `From HH:MM` when the window (today and yesterday) ends, the contest start when an earlier snapshot belongs to another contest, or a note that it stopped at the cap.
- While the Timeline is open, new snapshots join at the top about every five minutes and are announced to screen readers (`New Step at 14:05`). If a refresh fails, a notice says so and the rail stays as it was.
- The tabs follow the usual keyboard pattern: the arrow keys switch between Summary and Timeline, and Space or Enter activates the focused tab.
- Filters and Compact are kept while you switch between the Summary and Timeline tabs and start over when you reload. They are not saved in the address or in browser storage.
- Loading shows progress; if the manifest or the latest snapshot cannot be fetched you get an error with Retry. A snapshot that fails to load or is not fresh is marked on the rail, and the Steps either side are compared across it. Retry on a failed snapshot says "Retry failed" if it still cannot be fetched, and moves focus to the new Step when it works. A sport with no primary contest shows "There is nothing to follow live for this sport." and a rail with nothing to show says "No VIP shifts yet".
- The Timeline never changes your Seen mark; it has no unseen state. A divider reading `Last looked · HH:MM` (with the date when it is an earlier day) shows where your Seen mark falls, or where it was before you opened Shifts if you have opened the Summary; if it is older than the loaded range, a note at the tail says `You last looked at HH:MM, earlier than shown`.

## Profiles and VIP filtering

- Create multiple named profiles in `Settings`.
- Rules (optional):
  - `contains`
  - `exact`
  - `username`
- Matching is OR-based: any configured rule match includes the lineup.
- In Latest/Sport pages, switch between:
  - `All VIPs`
  - `Active profile only`

## History deep links

- History snapshot routes are timestamp-based (URL-safe), for example:
  - `/history/2026-02-13T18-25-00Z`
- The app resolves this via the UTC-day manifest and exact `snapshot_at` match.

## Common troubleshooting

- Login errors: verify username/password with your dashboard owner. If no code arrives, or your email "isn't set up", ask
  them to add your email.
- Session ended: the next time the page fetches data, the sign-in page appears. Signing in returns you to the page you
  were on.
- Snapshot not found in history: timestamp not present in that manifest day.
- Stale/error sport: check `Health` for status and updated time.
