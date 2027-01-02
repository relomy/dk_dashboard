# DK Dashboard Interface Design System

## Principles

- Optimize for rapid scanning in live use.
- Use a small set of reusable patterns across all routes.
- Prefer structure, spacing, and labels over decorative styling.

## Spacing And Layout Rhythm

- Base unit: `4px`.
- Scale: `4, 8, 12, 16, 20, 24, 32`.
- Page padding: `16px` mobile, `20px` desktop.
- Vertical rhythm:
  - Page sections separated by `16px`.
  - Related controls grouped with `8px` gaps.
  - Card internals use `8-12px` gaps.
- Content width:
  - Main content max width `1200px`.
  - Use responsive grids for sport cards and summary blocks.

## Typography Scale

- Geist for all visible text and numbers, the logo included. No mono font.
- Figures are tabular everywhere (set on `html`), so columns of numbers line up.
- Page title: `28px/1.2`, semibold.
- Section title: `20px/1.25`, semibold.
- Subsection title: `16px/1.3`, semibold.
- Body: `14px/1.45`, regular.
- Meta/helper text: `12px/1.4`, medium/regular.
- Use sentence case labels and concise wording.

## Color

Both themes are dark. The values are tokens in `src/tailwind.css`; components use the tokens and never hard-code a color.

- Neutrals: background, ink (`foreground`), dim (`muted-foreground`), card surfaces and borders. The logo, links, focus
  rings, buttons, active navigation and the signed-in user's own rows are neutral. The active bottom tab is ink, and the
  VIPs star fills when active.
- Green (`cashing`) means cashing and nothing else.
- Rose (`non-cashing`) means not cashing.
- Amber means the cash line (`cash-line`) and ownership (`own-1` to `own-5`).
- `panel-cashing`, `panel-non-cashing` and `panel-neutral` (no margin to show) tint the panel behind a VIP's or Train's
  position; `panel-cashing` also tints the user menu's
  Contests item once something was cashed. Muted text on each uses its `panel-dim-*` token.
- A movement (a rank or points delta, have or fade) is not a cashing state: it reads in ink, with a sign, arrow or word.
- Value tiers, position chips, VIP identity and game status keep their own hues.

### Exception: data Status and load errors

Data Status reports on the system, not on a contest, so it may use green, amber and rose: `status-fresh` (the
in-progress emerald), `status-stale` (amber) and `status-error` (rose; maroon in Mocha). Load and request errors use `status-error` too.
Use only the `status-*` tokens for these, never a cashing or cash-line token, and always pair them with words or an
accessible label.

## Borders, Radius, Shadow

- Border color: one neutral stroke token for all surfaces.
- Surface radius:
  - Panels/cards: `12px`
  - Inputs/buttons/badges: `8px`
  - Pills/status chips: `999px`
- Shadow:
  - Default panels: subtle single-layer shadow.
  - Elevated/focus states: slightly stronger shadow plus clear ring.
  - The floating phone tab bar is the exception: one flat colour, no shadow and no outline.

## Component Sizing

- Badge:
  - Height target ~`22-24px`.
  - Horizontal padding `8px`.
  - Text size `12px`, semibold.
- Button:
  - Min height `36px`.
  - Horizontal padding `12px`.
  - Font `14px`, semibold.
- Input/select:
  - Min height `36px`.
  - Horizontal padding `10-12px`.
  - Clear border and visible focus ring.

## Table Density Guidelines

- Default table mode: compact readable.
- Header row: sticky style not required yet; use stronger weight and subtle background.
- Cell padding: `8px 10px`.
- Row separators visible but light.
- Keep numeric columns right-aligned where practical.
- For dense data, require search first and preserve readable line-height.

## Accessibility Basics

- Focus:
  - All interactive controls must have a visible `:focus-visible` outline.
  - Outline must not rely only on color changes in text.
- Contrast:
  - Maintain readable text contrast on all surfaces.
  - Status chips pair color with text labels (`Fresh`, `Stale`, `Error`, etc.).
- Status semantics:
  - Never rely on color alone; always include a textual state.
- Touch/mobile:
  - Interactive targets should be comfortably tappable (>= `36px` high; >= `44px` in the phone's top bar and tab bar).
- Motion:
  - Keep motion minimal; no required animations for comprehension. It marks what is live or what just changed: the
    live dot's slow ripple, a breathing progress segment with no clock, the tab highlight sliding, the sheet opening,
    and the final standings picture drawing itself once. All of it stops under reduced motion.

## Loading, Empty, Error States

- Every data surface should have explicit handling for `loading`, `empty`, and `error`.
- Loading:
  - Use short, task-specific copy (e.g., `Loading latest snapshot...`).
  - Keep layout stable; do not shift major structure between loading and loaded states.
- Empty:
  - State what is empty and why when known (e.g., `No VIP lineups`).
  - Offer the nearest useful next action if applicable (change filter, refresh).
- Error:
  - Use plain-language summary first, technical detail second.
  - Keep key recovery actions close to the message (retry, change key).
  - Avoid color-only errors; include explicit text and structure.

## Link And Icon Sizing

- Links:
  - Body links at least `14px`.
  - Navigation/meta links can be `12-14px` but must remain readable and have clear hover/focus affordance.
- Icon sizing:
  - Inline with text: `14-16px`.
  - Navigation/control icons: `16-18px`.
  - Status/standalone icons: `18-20px`.
- Spacing:
  - Icon-to-label gap: `6-8px`.
  - Keep icons aligned to text baseline in inline contexts.
- Touch targets:
  - Any icon-only control must provide a minimum `36px` interactive target area.

## Reusable UI Patterns In This App

- Phone top bar (below `768px`): the selected sport by name over its game line, then the bell and avatar. No logo and no
  cash figure. `+N` counts the other sports; the name opens the sport sheet, and a swipe across it changes sport. A page
  with no sport of its own reads `DK/LIVE`.
- Sport sheet: a bottom sheet with one row per sport, grouped Live, Upcoming, Finished, Other: name and game line, then
  VIPs cashing over the cash line; "Contests" at the foot.
- Contests list (`/contests`): one column of unboxed rows divided by rules, under small day headings. A row is a
  `28px` icon (a live dot while running, a play triangle when it opens a replay), the name with the sport and result
  under it, and at the right the best margin over a small line with a dot per VIP and the cash line marked.
  The list's own sizes are a `22px` title, `15px` names and `13px` detail.
- Live dot: a `7px` in-progress dot with a slow ripple, only while a game is on. Stale or failed data stops and dims it,
  and the game line says which in words.
- Slate progress: `3px` segments along the foot of the top bar, one per game that is not postponed or cancelled: finished, live, unknown (empty), then to come. A live
  game with no clock is a dim breathing segment. It is decorative, and absent without live data.
- Phone tab bar: floats over the page, `52px`, four labelled tabs with a highlight that slides to the active one, which
  is ink. It narrows to icons on scroll down and returns on scroll up, at the top, or on a tab change.
- User menu: behind the initials, a sheet of tiles below `768px` and a `280px` dropdown of rows from there up, with the
  same order: Contests, Settings, then History, Health and Admin for the Owner only, then who is signed in and a quiet
  Sign out. Contests is the largest item. It is tinted `panel-cashing`, with its record in `cashing`, only once the user
  has cashed in the last 30 days; with none cashed or no results it is a neutral raised surface in ink. Health has the
  data's age under it, with a `6px` still dot in the data Status color and "Stale" or "Error" in words.
- Settings: one plain column (`448px` at most), three sections divided by rules, never cards: DraftKings username,
  Theme, Signed in. Controls are at least `44px` high. A quiet good result is muted text with an ink tick ("Found in 7
  contests"); a line that needs action ("No entries found") is ink, as are load and save failures. Neither is green or amber. Each theme is a swatch
  in its own tokens; its three dots include that theme's green and teal, which preview the palette and say nothing
  about a contest.
- `page` wrapper with consistent heading + meta/action row.
- `panel` surface for grouped content.
- `action-row` for grouped controls (refresh, change key, filters).
- `field`, `field-grid`, and `form-grid` for labels/inputs.
- `data-table` for player pools and health diagnostics.
- Lineup row (VIPs and Trains): unboxed two-line rows grouped by game state, each opening on its own. Points grow in
  size and weight with the score; the divider under a row carries a meaningful measure (points over projection, or
  holes played in golf). Rows glide on re-order unless the user asks for reduced motion.
- The crowd (VIPs and Trains panel): one dot per standings entry, coloured by which side of the cash line it is on
  (neutral with no line or before the start), lit for the selected pile, VIP avatar pins with stems above, three axis
  figures below. It is one image with a text description; the tabs and rail are the keyboard route between VIPs.
- Crowd zoom (phones only): when a few high scores squash the rest, the crowd opens on a range that leaves out only
  those, at most a tenth of the entries, if that widens the rest at least one and a half times. The cash line and the
  selected VIP or Train stay in range. A quiet text button in its own `28px` row under the axis, at the right edge,
  reads "N higher" with a chevron, or "Zoom in"; its `44px` touch area reaches down and sideways only. No button and no
  row where zooming would not help, with no cash line, or before the start. The choice lasts until the sport or contest
  changes. Dots, line and label glide together.
- Phone tabs over a panel: a side of the strip with more to scroll to fades out; the fade stops short of the selected
  tab.
- The ownership panel (Players, from tablets up): one bar per player, grouped final, in play, not started, most owned
  first; width and height both show ownership, with ownership DraftKings has not revealed hatched at the end. A drag or a
  hover reads a bar; a filter or a search dims the rest. It is one image with a text description.
- The player strip (phones, in its place): one slice per owned player, grouped by on every VIP, on some, on none, with a
  5px gap between groups. Width is ownership, with a minimum so every slice stays visible (under 2px in a large pool), and a group of thin slices drops the lines between them; fill is points against the pool's
  highest. Gold means a VIP has the player (dimmer for only some), grey means none; the group buttons and the headline
  say so in words. A tap keeps a player. It is one slider for the keyboard and a screen reader. With no VIPs, before the
  start and under the cut panel, phones keep the earlier panel, without the game line the top bar already shows.
- On phones the line under a player row is grey when no VIP has the player, and the kept player's row is tinted.
- The cut panel (golf Players, while a cut is projected) takes the ownership panel's place: one column per score to
  par, shaded by its chance of being the cut, with a dot per owned golfer piled on their score, brighter when more owned.
  Inside or outside the cut is never green or rose. It is one image with a text description.
- Live desktop (from `768px`): a `256px` left rail for Players, VIPs and Trains, and from `1280px` a `320px` right rail
  (below that it sits under the centre in two columns). The panel is flush with the top bar and left rail, and the
  selected rail row takes the panel's tint and joins it. Players yet to play sit beside the rest (about `1.75:1`) once
  the centre has room, and stack below it.
- Games (Live, only with two or more): below `768px` a ticker under the top bar that scrolls sideways, two lines per
  game; from `768px` a "Games" list at the foot of the left rail, one line per game. Live first, then upcoming,
  unknown and final (dimmed); a filled dot is live, a hollow one upcoming. Choosing a game filters Players to it.
- Replay (`/my-contests/:contestId/replay`): the Live desktop columns (VIP rail, panel, right rail from `1280px`), with
  turning points in the right rail and above the lineup below that. The margin chart sits inside the tinted panel and
  is one slider. The chosen VIP's line is `2.5px`, green above the cash line and rose below; the others are `1.5px` in
  their VIP colour, which repeats from the seventh VIP, so the chosen one is also named and bold. Time still to come is
  drawn faint, and a stretch with no snapshots is hatched. The play button is a `44px` circle. While the contest runs
  the header carries a Live tag with a pulsing dot (a finished one a Final badge, stopped updates neither), the chart ends
  at "now", a dashed line reads "you last looked", and "Back to live" sits beside Play when looking back. Live's VIP panel
  links in with a `52px` row under it: a `76×28` margin line, "The contest so far" and a chevron. A finished replay that
  saw the contest end has an outline "Save GIF" button under the chart panel. It becomes, in place: the choice
  ("Everyone", "Feature {VIP}", Cancel); a progress bar with the percentage and Cancel; the GIF at up to `240px` wide with
  Share GIF (touch screens that can share files), Download and Close, and a line pointing to Download if sharing fails; or
  an error with "Try again". The GIF itself is always the Dark theme, with its own line colours. It opens on an empty chart holding the
  time range, draws nothing past the time shown, and scales the chart to the widest margin so far, the cash line held in
  the middle. "Everyone" puts the VIPs
  together against the line: a score box (neutral, tinted `cashing` for all in and `non-cashing` for none) holding
  "{N} VIPs vs the cash line" until the scores part, then "{n} of {N} in the cash", then "{n} of {N} cashed" (a dash for
  the count while any VIP is unscored); captions in
  `non-cashing` for dropping out, `cash-line` for drawing level and `cashing` for climbing in, with a muted line under them naming the one player behind the whole pause ("Missed …" if
  they didn't roster them); and rows split by a
  `cash-line` divider labelled "cash line", drawn once there has been a line. In both styles rows take their new places
  at once, so no name passes behind another, and one that has just crossed flashes in the tone of its new side.
- Final standings (`/my-contests/:contestId`): the result, then the field drawn as distance from the cash line. The
  margin is the largest figure (`96px`, `56px` on phones), under "Cashed" or "Missed the cash". A `2px` `cash-line`
  rule splits the page; each row has a line from it, `cashing` right or `non-cashing` left, with rank, name and exact
  distance past its end. Rows are `26px`; the user's has a thick bar (`48px` row, `42px` on phones). A tie of 5 or more
  is one row. From `980px` the result sits beside the picture, on the right when no row is above the line; below that
  it is stacked and Replay stays on the first screen. Rows show a payout only when paid entries win different amounts.
  - Scale: linear. It breaks, with two slashes and "N points", only when every row shown is on one side of the line,
    all are at least 10 points out and the first part would stand for more than 30% of the largest distance. The first
    part takes 25% of the width, so at 30% or less the break would not spread the rows.
  - Type outside the scale above: the margin `96px` (`56px` stacked); the cash line figure in its place `64px`
    (`40px`); stacked payout `30px` and desktop payout and rank `24px`; the user's row `24px` (`16px` stacked); other
    rows `14px` (`13.5px`); counts, ranks and notes `13px` and `15px`; `7px` to `8px` initials inside row avatars.
  - Beside the result, a side with too few rows to fill its height, or a list that ends just past the line, leaves
    empty rows above or below. The picture grows past `740px` when a long "Your entries" list needs it. The user's
    bar is never shorter than `4px`.
  - Load motion, once per page load, about a second, transforms and opacity only: the line `0-250ms`, rows outward
    `150-750ms`, the user's bar `650-1050ms`, `cubic-bezier(.22,1,.36,1)`. Text is in place from the first frame.
  - With no entry it opens on the cash line, which takes the margin's place. With no cash line there is no picture.
- `list-panel` and `item-card` for timeline lists.
