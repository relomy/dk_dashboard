# DK Dashboard

A dashboard for following DraftKings daily-fantasy contests in real time —
tracking specific entrants ("VIPs") through a contest and reading the live
state of the field as games play out.

## Language

### Data capture

**Snapshot**:
A point-in-time capture of DraftKings data across all sports at a single moment.
_Avoid_: dump, export

**Latest**:
The most recent snapshot. It is a snapshot, not a page; the Live view is the app's landing view.

**Manifest**:
A per-day index of the snapshots captured on a given UTC day.
_Avoid_: index, catalog

**History**:
The browsable list of past snapshots, resolved through manifests.

### Freshness and lifecycle

**Status**:
A sport's data freshness — fresh, stale, or error. Describes the _data_, not a
contest.
_Avoid_: state

**State**:
A contest's lifecycle position — upcoming, live, completed, or cancelled.
Describes the _contest_, not data freshness.
_Avoid_: status

**Health**:
The diagnostics view of snapshot freshness and per-sport status.

**Final standings**:
A contest's standings once its state is completed. "Final" describes the
contest here; for a player's game it is a **Game status**.
_Avoid_: final results, final scores

### Sports and contests

**Game**:
One match in a sport's slate, away at home, with its own **Game status**, which
may be unknown.
_Avoid_: competition, matchup (a player's side of a game)

**Sport**:
A DraftKings sport (e.g. NBA, NFL) that groups its own contests and player pool.

**Contest**:
A single paid DraftKings competition with entries, a prize pool, and a lifecycle
state.

**Primary contest**:
The one contest per sport chosen as the focus of the live sweat view.
_Avoid_: main contest, featured contest

**Field**:
All entrants in a contest. When narrowed to the tracked subset, that subset is
the Watchlist, not the field.

**Watchlist**:
The tracked subset of a contest's entries, used as a stand-in for the field when
full contest data is unavailable.

**Ownership leaders**:
The ten entries in a contest with the most ownership remaining, ranked from the
whole field rather than chosen by you.
_Avoid_: watchlist

### People and entries

**VIP**:
A person/entrant you deliberately track through a contest. A VIP is always a
person, never a lineup.
_Avoid_: user, player

**User**:
An authenticated person who can sign in to the dashboard; holds the role of
Owner or Friend.
_Avoid_: account

**Owner**:
A User role with administrative rights, including creating other users.

**Friend**:
A standard, non-administrative User role.

**Access sign-in**:
Signing in with a one-time code sent by email. Cloudflare Access checks the code; the dashboard then starts its own
session for the User with that email.
_Avoid_: SSO, magic link

**Access list**:
The emails Cloudflare Access will send a code to, kept in Cloudflare. Being on it makes nobody a User: the Owner adds
that separately.
_Avoid_: allowlist (**Allowlist** is this glossary's list of unread paths)

**Profile**:
A locally saved, named set of rules for filtering which VIP entries you see. It
lives in the browser, not on a User.
_Avoid_: account, preset

**Entry**:
A single paid submission to a contest, with its own rank, payout, and lineup.
_Avoid_: ticket

**Standings**:
A contest's ranked list of entries, each with its rank, points, PMR, and whether
it is cashing. The authority for a VIP's header figures when its lineup row
carries none.

**Lineup**:
The roster of player slots that makes up an entry. An entry has exactly one
lineup.
_Avoid_: team, roster

**Slot**:
One position within a lineup, holding a player and an optional scoring
multiplier.

**Locked slot**:
A slot whose player DraftKings hides until their game locks. It shows only the
slot and "Locked", with no player details.
_Avoid_: hidden player

### Players

**Player**:
An athlete available in a sport's pool, carrying a salary, actual points, and
ownership.
_Avoid_: VIP

**Player pool**:
The full set of players available for a sport's contests.
_Avoid_: field

**Ownership**:
The share of a contest's entries that roster a given player, as a percentage.
_Avoid_: exposure

**Value**:
A player's scoring efficiency relative to salary — points earned per unit of
salary.

**Fantasy points**:
The score a player earns from DraftKings' scoring rules. The UI shows the number
unlabeled, with no "pts" or "FPTS".
_Avoid_: score, pts

**Projection**:
A player's real-time forecast of final fantasy points (`rt_projection`). Shown
unlabeled; absent for golf and Showdown Captains.
_Avoid_: forecast, proj

**Pace**:
A live player's projected value: projection divided by salary in thousands. It
colours the value pill while the game is in progress. Shown unlabeled.
_Avoid_: trend

**Game status**:
Where a player's game stands right now — pre-game, in progress, or final.
Shared with `dk_results`; distinct from **Status**, which describes data
freshness.
_Avoid_: game state, phase

**Total ownership**:
The sum of ownership across every player in the pool — about one hundred
percent per lineup slot. Broken down by game status into final, in play and not
started, with status unknown kept apart.

**To come**:
The share of total ownership in play, not started or not revealed. Status unknown
is not counted.

**Not revealed**:
Ownership behind locked slots, which the feed does not name: slot count times one
hundred percent, less the pool's total ownership. Golf has none.

**Lineup ownership**:
The sum of ownership across one lineup's players; high means chalky, low means
contrarian.
_Avoid_: total ownership (for a single lineup)

### Live golf

**Live golf**:
DataGolf's in-tournament state for one golfer: leaderboard position, score to par,
today's score and holes completed (or tee time before starting), and make-cut,
win, top-5, top-10 and top-20 chances, stamped with DataGolf's update time.
_Avoid_: DataGolf data, DG stats

**Today**:
The golfer's score to par for the current round, shown like To Par.

**Golfer match**:
The pairing of a DraftKings golfer with a DataGolf golfer by name, made by exact
name, by **Name correction** or by fuzzy similarity. A fuzzy pairing is always
shown as a guess, marked "≈".

**Name correction**:
A known pairing of a DraftKings golfer name with a DataGolf golfer name that
differs, recorded by the producer so the golfers match by record rather than by
guess.
_Avoid_: alias

**Cut distribution**:
DataGolf's probability that the tournament's cut falls at each score to par. It
belongs to the tournament, not to a contest or a golfer, and does not exist in a
no-cut event or once the cut is made.

**Projected cut**:
The most likely score in the **Cut distribution**; the lower score when two are
equally likely.
_Avoid_: cut line (**Cash line** is this glossary's only "line"), median cut

**Behind**:
Live golf whose DataGolf update time lags the snapshot's time by 15 minutes or
more, shown with the lag in minutes, hours or days ("behind 45m", "behind 2h",
"behind 1d"). The golf badge is hidden when no listed golfer is mid-round, that
is, has a hole-count `thru` (not "F", a tee time or a withdrawal). It describes
DataGolf's data alone, not the sport's **Status**.
_Avoid_: stale

### Cash and scoring

**Cash line**:
The score or rank cutoff that separates paid entries from unpaid ones in a
contest.
_Avoid_: bubble, cut

**Cashing**:
The condition of an entry being on track to win a payout, or having won one.
_Avoid_: in the money

**Distance to cash**:
A projected, positional signal: how far a VIP's entry sits above or below the
cash line right now, measured in points or rank. It says _whether_ an entry is
on track, not how much it wins.

**Payout**:
The money an individual entry wins, credited when it finishes above the cash
line. A monetary outcome — distinct from distance to cash, which is only a
position relative to the line.
_Avoid_: winnings

**Prize pool**:
The total money a contest distributes across all paid entries.
_Avoid_: pot

**PMR (Player Minutes Remaining)**:
The total game minutes left across all players in a lineup; more PMR means more
scoring still to come.
_Avoid_: time remaining

**Non-cashing**:
Entries currently sitting below the cash line.

**Margin**:
An entry's points minus the cash line's points at one moment. Zero is level with the line.

**Replay**:
The playback of a contest, finished or still running, showing each VIP's margin through the slate.
_Avoid_: history (the browsable list of past snapshots)

**Turning point**:
A moment in a replay where a VIP crossed the cash line, or their margin moved most. It names the player who gained,
never a play: snapshots only show points changing.
_Avoid_: highlight, key play

### Trains and leverage

**Train**:
A group of entries riding the same, or nearly identical, lineup.
_Avoid_: cluster, stack

**Train finder**:
The view that surfaces the largest and most relevant trains in a contest.

**Leverage**:
How much a VIP's outcome diverges from the field's, driven by differences in
player ownership.

**Swing player**:
A player with high remaining ownership whose performance will move many entries
at once.

**Partial leverage**:
A VIP's leverage figures when their lineup has a locked or unresolved slot, so
their ownership remaining is undercounted.

**Field remaining scope**:
What the field's average ownership remaining was averaged over: the whole
contest field, or only the watchlist.

**Uniqueness delta**:
The gap between a VIP's remaining ownership and the field's; positive means the
VIP is more unique than the field.

**Ownership remaining**:
The share of ownership tied to players who have not finished their games —
unrealized ownership that can still move results. Applies to an entry (its
lineup's unfinished players) or to the whole pool (the pre-game and in play
parts of total ownership).

**Ownership in play**:
The share of a VIP's ownership coming from players whose games are currently
underway.

### Appearance

**Theme**:
The dark palette the app is drawn in, chosen on Settings and saved in the browser.
Dark is the default; every other theme is also dark (ADR-0007).
_Avoid_: skin, color scheme

### Verification

**Live contract**:
The checks that the Live view reads real producer snapshots correctly: its
invariants and its unread paths, run by the contract test on prod fixtures and
goldens, and by the prod check on a prod snapshot.

**Invariant**:
A hand-written rule about what the Live view shows for a snapshot, such as
"every VIP card has a numeric rank".

**Unread path**:
A field the snapshot emits that the Live model never reads.

**Allowlist**:
The reviewed list of unread paths the Live view leaves unread on purpose, each
with its reason. Any other unread path fails the Live contract.

**Presence rule**:
An expectation that a snapshot field is filled, always or in a given game state.
_Avoid_: required field, null check

**Presence warning**:
A presence rule a published snapshot broke, recorded in the snapshot itself. The prod
check reports each with its path and rule; a run that fails only on these is a
producer problem, not a dashboard one.
_Avoid_: validation error

**Prod fixture**:
A real prod snapshot committed to this repository, trimmed only by dropping array
elements.
_Avoid_: captured fixture, producer fixture, mock

**Golden**:
A snapshot the producer designed and publishes with its contract.
_Avoid_: golden envelope, sample

**Prod check**:
A one-off run of the Live contract against a snapshot read straight from prod.
_Avoid_: production check

**Producer commit**:
The producer commit that built a snapshot, when the snapshot records one.
_Avoid_: producer version, build ID

**Producer pin**:
The producer commit whose schema and Goldens this repository's types and contract
suite are checked against, recorded in `contract/producer-pin.json`. It moves only
when a Bump PR merges.
_Avoid_: producer version, contract version

**Bump PR**:
The one open pull request that moves the Producer pin to the producer's latest
`main`. Its CI is the verdict on whether the dashboard still fits.
_Avoid_: contract bump, producer update

### Shifts

**VIP shift**:
One reported difference in a VIP's standing or lineup since the Seen mark: a move
in rank, points or distance to cash, a player's points, a slot reveal, or a
player's game going final. Each has a High or Normal priority.
_Avoid_: change, event, delta, alert

**Cash crossing**:
A VIP entering or leaving cashing. The only VIP shift with High priority.
_Avoid_: bubble burst

**Cash line move**:
The cash line itself moving, in points or rank, between two moments. Can be the
cause of a cash crossing: a VIP can leave cashing because the line rose, not
because their lineup did badly. It is named as the cause only when the line's
move alone explains the crossing.

**Seen mark**:
The point in time the Shifts feed measures from: the primary contest as you last
acknowledged it. Everything newer is unseen. A quick return to the dashboard
acknowledges only the VIP shifts, cash line moves and state changes that have
been on screen, such as in the banner or a VIP panel. Opening the Shifts Summary acknowledges
everything.
_Avoid_: baseline

**Shifts feed**:
The list of everything that moved for your VIPs since the Seen mark, most
important first: VIP shifts, cash line moves, and a contest's state changing.
_Avoid_: changes feed, activity feed, notifications

**Timeline**:
Every VIP shift in a sport's primary contest, one step per snapshot, newest first
and timestamped, reaching back as far as History is loaded. A log you browse, with
no unseen state.
_Avoid_: history, activity log

**Step**:
One snapshot's slice of the Timeline: the VIP shifts between that snapshot and the
one before it, one row per VIP that shifted.
_Avoid_: entry, event

**Gap**:
A snapshot in the Timeline for which no step could be built, because it failed to
load, is missing, or was skipped as not fresh.
_Avoid_: hole, error row

**Range note**:
How far back the Timeline reaches: from a time ("From HH:MM"), the contest start, or
the cap.
_Avoid_: footer

**Range meter**:
The number of snapshots loaded for the Timeline, measured against the cap.

**Compact**:
The same Steps with each change reduced to one short line.
_Avoid_: list mode, sentence view

**Contest state** (kind):
A kind of Timeline change: a contest's State changing, such as going live or
completing.
