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

- `Live (/live/:sport)`: in-game sweat page for a single sport's primary contest. Prioritizes VIP board + player pool, then ownership/train, with standings kept secondary.
- `Contests`: running, upcoming and finished contests of every sport, described [below](#contests).
- `History` (Owner's menu): past snapshots from manifest metadata; open a timestamp to view that snapshot. For how a contest changed as it went, see Contest replay below.
- `Shifts (/shifts/:sport)`: where each VIP stands against the cash line and what moved since you last looked, with a way into the contest's replay. Old `/shifts/:sport/timeline` addresses open this page.
- `Health` (Owner's menu): snapshot freshness and per-sport status diagnostics.
- `Settings`: your DraftKings username, the theme and your account, described [below](#settings).

## Contests

`/contests`, "Contests" in the user menu, lists the contests of every sport: the running ones first, then the upcoming
ones, soonest first, then the finished ones by day. It shows the last week of finished contests; "Show older contests" adds more.

- Each row has the sport and how many VIPs cashed, with the best VIP's margin over the cash line and a dot per VIP.
- A row with a play triangle opens the replay. A running contest opens in Live, with "Replay so far" under it. Other
  finished contests open their final standings.
- An upcoming row has how many VIPs are in, the start time, and the countdown or the day. After the start it waits there
  for the first scores. It opens that contest's upcoming page, and "Mine" leaves it out.
- Finished contests without VIPs are folded away for each day.
- The sport list filters the page. "Mine", shown if you have entries, keeps only your contests and shows your rank, the
  distance to the cash line and your payout, with a link to the final standings. Your results cover the last 30 days.

## Final standings

Shows whether you cashed and by how much, and how far each nearby entry was from the cash line. Every entry is
listed underneath.

## On a phone

- The top bar names the sport you are looking at, with its game line. `+N` counts the other sports: tap the name for a
  list of them all, or swipe across it to move to the next one. "Contests" is at the foot of the list.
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
  - Captain ownership (Showdown, golf's has none): the share of the field that captained a player, which Own includes.
    It shows once the contest has started and the snapshot carries it. The desktop table has a "Cpt" column after Own;
    a narrow table drops Value to make room, unless sorted by it.
    A phone row shows "cpt %" where Value was among its two small figures; sorting by Value still leads with Value.
    It is in whole percent ("<1%" above zero and under one), muted under 5%, and a dash for a player without it.
  - Captains on Players (Showdown, golf's has none): an outline marked "CPT" holds the circles of the VIPs who have the
    player as Captain; the other VIPs with the player follow it. Captains take the places first when a row has too many
    VIPs to show them all. An opened phone row lists the captains first, with "CPT" after the name. A Captain in a
    Locked slot is not marked until revealed.
- Phone Players strip (a contest under way or finished, with VIP lineups, outside golf's projected cut): one slice per
  owned player, grouped by on every VIP, on some and on none. A slice's width is ownership and its fill is points;
  gold means a VIP has the player. The headline names the biggest threat: of the players no VIP has, the one with the
  most ownership times points, with their ownership and points under the name ("Biggest miss" once the contest is
  finished). While none of them has scored it reads "Most popular" and names the most owned, as it does for a group
  VIPs hold. A player being read or kept is headed by which VIPs have them, and with filters that leave nobody it says
  so. Drag across the strip to read players; tap one to keep it, which moves its row to the top, and tap again to let
  go. The three group buttons below filter the list, replacing "All" and "On a VIP"; "Still to play" and its number
  follow the chosen group, game and search. While a VIP has a hidden lineup spot or no lineup, the wording is
  "showing", since that VIP may have the player, and with a lineup missing no player is called on every VIP. With
  several games a bar splits ownership into done, playing and to come, naming any share with no game status.
- Games (only when the snapshot carries two or more): a row under the top bar that swipes sideways on a phone, a "Games"
  list in the left rail from tablets up. Live games come first, then upcoming (start time, with the weekday on another
  day), unknown (matchup only) and final. A live game shows "11m left" from its own clock (NBA and NFL), else from its
  players' minutes, else "Live"; a clock at 0 reads "Live" too, and stale data shows no clock. Choosing a game opens Players with only its players, dimming the rest in the ownership panel; choosing it again
  there clears it. When two games are between the same teams, either shows both teams' players and neither takes a player's minutes.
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
  VIP). On a phone, when a few very high scores would squash everyone else together, the crowd opens zoomed in around
  the cash line: "3 higher" under it shows them (with "· 1 VIP" when a VIP is among them), and "Zoom in" goes back. The choice stays until you change sport or
  contest. On a phone, a faded edge on the tabs over the panel means there is more to scroll to), a link to the Train they share most with, three facts (projection, PMR, average ownership; distance to first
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

- A link at the right end of the Shifts heading opens the contest's replay: `Contest so far` while the contest runs,
  `Replay` once it is finished. It is left out when the contest has no replay or one with no VIPs; while the contest
  runs, a replay that appears is picked up within 5 minutes.
- The VIP with your DraftKings username is called "You", here and in the banner. With several entries, each keeps
  DraftKings' number: "You (1/2)". The avatar still shows your username's initials.
- One row per VIP on a shared points scale, with the cash line as a fixed amber mark. A ring is where the VIP was, a dot is where they are now; green means cashing and rose means not. Level with the line counts as cashing.
- Each row shows the VIP's points to cash. A VIP who crossed the cash line says why: what they scored and what the line did over the same stretch (`Fell out. Scored 12.30, but the line rose 23.52`). Other rows show points scored and rank.
- Crossings come first, then the biggest moves in points to cash. A VIP with nothing new comes last and reads `No change`.
- The heading says when the comparison starts and how far the cash line has moved since.
- Tap a row on a phone to see the players who scored, newly revealed players and the stats line. On a wider screen they sit in a panel beside the rows.
- Opening the Summary marks everything as seen, which clears the banner and the count in the top bar. The rows keep comparing from where you were before you opened it, and keep updating, until you leave the Shifts page. Opening the replay and coming back counts as leaving, and so does reloading. So does coming back to a Shifts page left in a hidden tab for 10 minutes or more: the rows restart from the last moment you could see the Summary. A shorter absence keeps them.
- Anything that arrives while the tab is hidden stays unread until you can see the Summary.
- Coming back to the dashboard within 10 minutes clears only the shifts that have been on screen while the tab was visible, such as a crossing in the banner or the sentence in a VIP panel. The count in the top bar does not count. After a longer absence nothing is cleared by itself.
- Once the contest completes, the page shows final standings.

## Contest replay

`/my-contests/:contestId/replay` plays back how a contest went, and follows it while it is running. A finished contest
has three ways in: the Replay row under its name on its page, opened from Contests, Replay at the right end of Live's Final
row, whose back link returns to Live, and Replay in the Shifts heading. All are left out when the contest has no replay
or one with no VIPs. The ways in while it runs are described [below](#following-a-running-contest).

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
- **Save GIF**, under the chart of a finished replay that saw the contest end, makes a 13-second animated GIF to post
  elsewhere. It starts on an empty chart and never draws ahead of the time shown, so the ending stays hidden. It is made
  in your browser, always in the Dark theme, with times in your zone. A computer downloads it; a phone that can share
  files offers Share GIF instead. VIPs whose lineups hold the same players share one line and row.
  - **Everyone** shows the VIPs together against the cash line. A count such as "3 of 4 in the cash" updates once the
    scores part, and the list is split at the cash line; a VIP exactly on the line is in the cash, as on the page. It
    pauses up to four times, first where nobody is in the cash after someone was above the line, or everybody is after
    someone was below it, then on the crossings that count most,
    saying who crossed or drew level and, where one player moved all of them, who that was. It ends on how many cashed. With no cash line it is a plain ranked list.
  - **Feature** follows the chosen VIP with the others behind, pausing on up to four of their turning points.

### Following a running contest

- While a contest runs, the Shifts heading has a `Contest so far` link, and the VIP panel on Live has a row, "The
  contest so far", with a small line of the chosen VIP's margin. It opens the replay on that VIP, and the back link
  there returns to Live. The row appears only when the contest has a replay file that is still being updated; if updates
  resume after a gap, the row returns within 5 minutes.
- The page is tagged Live and looks for an update every minute. The chart ends at "now", the play button reads "Replay so
  far" with the time of the last update under it, and the share of time cashing is "so far".
- At the end of the chart the page follows each update. If you are looking back it stays on the time you chose (or the
  nearest one, once older steps are thinned out), and "Back to live" returns to the end.
- A dashed line marks when you last looked at Shifts for this contest, and turning points, newest first, are divided
  there. Both are left out if Shifts has nothing for the contest or that time is off the chart. Opening the replay does
  not change what Shifts counts as seen. Opened from the Shifts heading, the line marks where you had last looked before
  that visit to Shifts, though opening Shifts has since marked everything seen.
- When the last update is 12 minutes old the Live tag goes and the page says when updates stopped; it does not call the
  contest final. It then looks every 5 minutes, and stops once the last update is an hour old. Reload to look again.

## Settings

- **DraftKings username** finds your contests and marks you in Shifts. With none saved, your login name is used.
  Save appears once you change the field, and "Use login name instead" clears a saved name. Under the field, the page
  says in how many contests of the last 30 days the name in use was found, or that it found none. If your saved name
  cannot be loaded, "Try again" loads it again.
- **Theme** is saved in this browser.
- At the bottom are your username and role, with Sign out.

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
- Stale/error sport: Owner's `Health` shows status and time.
