// A seeded Sunday of NFL, played out into replay files: a pool of invented players, a field of
// lineups that sets the cash line and the ranks, and VIPs picked from that field by how they ran.

const STEP_MS = 5 * 60_000;
const START = Date.parse("2026-12-20T18:00:00Z");
/** 1:00 PM to 11:25 PM in New York. */
const STEPS = 126;
const GAME_STEPS = 37;
/** When each window's games start, as steps: 1:00, 4:25 and 8:20. */
const WINDOWS = [0, 41, 88];
const FIELD = 367;
const PAID = 160;
const SLOTS = ["QB", "RB", "RB", "WR", "WR", "WR", "TE", "FLEX", "DST"];

type Status = "upcoming" | "live" | "final";

interface Player {
  key: string;
  name: string;
  position: string;
  team: string;
  start: number;
  appeal: number;
  points: number[];
}

interface Entry {
  picks: Player[];
  points: number[];
}

/** mulberry32. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Random = () => number;

const cents = (value: number) => Math.round(value * 100) / 100;
const iso = (step: number) =>
  new Date(START + step * STEP_MS).toISOString().replace(".000Z", "Z");

const FIRST =
  "Ari Bo Cal Dex Eli Finn Gus Hal Ike Jude Kit Lou Mac Ned Oz Pax Quin Rex Sol Taj".split(
    " ",
  );
const LAST =
  "Alder Brook Crane Dunn Ellery Frost Gale Hollis Ives Judd Keel Lark Moss Nash Orr Pike Reed Stroud Thorne Vale Wren".split(
    " ",
  );
const TEAMS =
  "ATL BAL BUF CHI CIN CLE DAL DEN DET GB HOU KC LAR MIA MIN NYJ".split(" ");
/** Players per position in each window, and the points one scores in a whole game. */
const POSITIONS = [
  { position: "QB", count: 3, mean: 17 },
  { position: "RB", count: 6, mean: 12 },
  { position: "WR", count: 9, mean: 11 },
  { position: "TE", count: 3, mean: 8 },
  { position: "DST", count: 3, mean: 6 },
];

/** Points arrive in bursts while the game is on. */
function score(random: Random, start: number, total: number): number[] {
  const bursts = Array.from({ length: GAME_STEPS }, () =>
    random() < 0.22 ? random() ** 2 : 0,
  );
  const sum = bursts.reduce((a, b) => a + b, 0) || 1;
  let running = 0;
  return Array.from({ length: STEPS }, (_, step) => {
    const into = step - start;
    if (into > 0 && into <= GAME_STEPS) {
      running += ((bursts[into - 1] ?? 0) / sum) * total;
    }
    return cents(running);
  });
}

function pool(random: Random): Player[] {
  const players: Player[] = [];
  WINDOWS.forEach((start) => {
    POSITIONS.forEach(({ position, count, mean }) => {
      for (let i = 0; i < count; i += 1) {
        const index = players.length;
        const team = TEAMS[index % TEAMS.length] ?? "ATL";
        players.push({
          key: `nfl:${1000 + index}`,
          name:
            position === "DST"
              ? `${team} Defense`
              : `${FIRST[index % FIRST.length]} ${LAST[(index * 8) % LAST.length]}`,
          position,
          team,
          start,
          appeal: 0.15 + random() ** 2,
          points: score(random, start, mean * (0.2 + random() * 1.8)),
        });
      }
    });
  });
  return players;
}

/** A lineup drawn by appeal, one player per slot and none twice. */
function draft(random: Random, players: Player[]): Entry {
  const picks: Player[] = [];
  SLOTS.forEach((slot) => {
    const open = players.filter(
      (player) =>
        !picks.includes(player) &&
        (slot === "FLEX"
          ? ["RB", "WR", "TE"].includes(player.position)
          : player.position === slot),
    );
    let at = random() * open.reduce((sum, player) => sum + player.appeal, 0);
    const found = open.find((player) => (at -= player.appeal) <= 0);
    picks.push(found ?? open[0]);
  });
  return entry(picks);
}

const entry = (picks: Player[]): Entry => ({
  picks,
  points: Array.from({ length: STEPS }, (_, step) =>
    cents(picks.reduce((sum, player) => sum + (player.points[step] ?? 0), 0)),
  ),
});

interface World {
  random: Random;
  players: Player[];
  field: Entry[];
  cashLine: number[];
  ownership: Map<Player, number>;
}

function world(seed: number): World {
  const random = seeded(seed);
  const players = pool(random);
  const field = Array.from({ length: FIELD }, () => draft(random, players));
  const cashLine = Array.from({ length: STEPS }, (_, step) =>
    cents(
      field.map((item) => item.points[step] ?? 0).sort((a, b) => b - a)[
        PAID - 1
      ] ?? 0,
    ),
  );
  const ownership = new Map(
    players.map((player) => [
      player,
      cents(
        (field.filter((item) => item.picks.includes(player)).length / FIELD) *
          100,
      ),
    ]),
  );
  return { random, players, field, cashLine, ownership };
}

const margins = (w: World, item: Entry) =>
  item.points.map((points, step) => cents(points - (w.cashLine[step] ?? 0)));

/** How a lineup ran against the line once scoring had begun. */
function run(w: World, item: Entry) {
  const values = margins(w, item).slice(6);
  const crossings = values.filter(
    (value, i) => i > 0 && value >= 0 !== (values[i - 1] ?? 0) >= 0,
  ).length;
  return {
    crossings,
    low: Math.min(...values),
    high: Math.max(...values),
    end: values.at(-1) ?? 0,
  };
}

/** The first field lineup not yet taken that ran this way. */
function pick(
  w: World,
  taken: Set<Entry>,
  wanted: (ran: ReturnType<typeof run>, item: Entry) => boolean,
): Entry {
  const found =
    w.field.find((item) => !taken.has(item) && wanted(run(w, item), item)) ??
    w.field.find((item) => !taken.has(item));
  if (!found) throw new Error("No lineup left to take.");
  taken.add(found);
  return found;
}

/** The same lineup with one Flex swapped, so two VIPs' lines run close together. */
function near(w: World, base: Entry): Entry {
  const flex = base.picks[7];
  const swap = w.players.find(
    (player) =>
      player.start === flex.start &&
      player.position === flex.position &&
      !base.picks.includes(player),
  );
  return entry(base.picks.map((player, i) => (i === 7 && swap) || player));
}

const statusAt = (player: Player, step: number): Status => {
  if (step < player.start) return "upcoming";
  return step < player.start + GAME_STEPS ? "live" : "final";
};

interface Point {
  step: number;
  kind: "into_cash" | "out_of_cash" | "gain" | "loss";
  margin: number;
  player: {
    player_key: string;
    name: string;
    gained: number;
    rostered: boolean;
    ownership_pct: number;
  } | null;
}

/** Crossings that hold for three steps, then the biggest moves: seven at most, four steps apart. */
function turningPoints(w: World, item: Entry): Point[] {
  const values = margins(w, item);
  const side = (step: number) => (values[step] ?? 0) >= 0;
  // The side of the line last held for three steps; only a change of it is a crossing.
  let held = side(3);
  const moves = values.slice(1).map((margin, i) => {
    const step = i + 1;
    const change = cents(margin - (values[i] ?? 0));
    const crossed =
      step > 3 &&
      side(step) !== held &&
      [1, 2, 3].every(
        (n) => step + n >= values.length || side(step + n) === side(step),
      );
    if (crossed) held = side(step);
    return { step, margin, change, crossed };
  });
  moves.sort(
    (a, b) =>
      Number(b.crossed) - Number(a.crossed) ||
      Math.abs(b.change) - Math.abs(a.change),
  );
  const chosen: typeof moves = [];
  for (const move of moves) {
    if (chosen.length === 7) break;
    if (!move.crossed && Math.abs(move.change) < 3) continue;
    if (chosen.every(({ step }) => Math.abs(step - move.step) >= 4)) {
      chosen.push(move);
    }
  }
  return chosen
    .sort((a, b) => a.step - b.step)
    .map(({ step, margin, change, crossed }) => {
      const up = crossed ? margin >= 0 : change > 0;
      const gained = (player: Player) =>
        cents((player.points[step] ?? 0) - (player.points[step - 1] ?? 0));
      const weight = (player: Player) =>
        gained(player) * (up ? 1 : (w.ownership.get(player) ?? 0));
      const best = (up ? item.picks : w.players)
        .filter((player) => up || !item.picks.includes(player))
        .filter((player) => gained(player) > 0)
        .sort((a, b) => weight(b) - weight(a))[0];
      return {
        step,
        kind: crossed
          ? up
            ? "into_cash"
            : "out_of_cash"
          : up
            ? "gain"
            : "loss",
        margin,
        player: best
          ? {
              player_key: best.key,
              name: best.name,
              gained: gained(best),
              rostered: up,
              ownership_pct: w.ownership.get(best) ?? 0,
            }
          : null,
      };
    });
}

/** DraftKings hides a player until their game locks, when `hides` is set. */
function lineups(item: Entry, hides: boolean) {
  return (hides ? WINDOWS : [0]).map((from) => ({
    from_step: from,
    slots: item.picks.map((player, i) => ({
      slot: SLOTS[i],
      player_key: hides && player.start > from ? null : player.key,
      multiplier: 1,
    })),
  }));
}

interface Options {
  id: string;
  name: string;
  vips: string[];
  hides: boolean;
}

function file(w: World, lineupsOf: Entry[], options: Options) {
  const rank = (item: Entry, step: number) =>
    1 +
    w.field.filter(
      (other) =>
        other !== item && (other.points[step] ?? 0) > (item.points[step] ?? 0),
    ).length;
  const rostered = new Set(lineupsOf.flatMap((item) => item.picks));
  return {
    schema_version: 1,
    contest_id: options.id,
    sport: "nfl",
    contest_name: options.name,
    start_time: iso(0),
    completed_at: iso(STEPS - 1) as string | null,
    ends_final: true,
    paid_places: PAID,
    entry_count: FIELD as number | null,
    steps: w.cashLine.map((cash_points, step) => ({
      at: iso(step),
      cash_points,
      gap_before: false,
    })),
    players: Object.fromEntries(
      w.players
        .filter((player) => rostered.has(player))
        .map((player) => [
          player.key,
          {
            name: player.name,
            position: player.position,
            team: player.team,
            ownership_pct: w.ownership.get(player) ?? 0,
            game_start: iso(player.start),
            points: player.points,
            status: player.points.map((_, step) => statusAt(player, step)),
          },
        ]),
    ),
    vips: lineupsOf.map((item, i) => ({
      entry_key: `${options.id}-${i + 1}`,
      name: options.vips[i] ?? `vip_${i + 1}`,
      points: item.points,
      rank: item.points.map((_, step) => rank(item, step)),
      lineups: lineups(item, options.hides),
      turning_points: turningPoints(w, item),
    })),
  };
}

export type ReplayFile = ReturnType<typeof file>;

/** Keeps only the steps listed, renumbering everything that points at one. */
function keep(source: ReplayFile, steps: number[]): ReplayFile {
  const cut = <T>(values: T[]) => steps.map((step) => values[step]);
  const to = (step: number) => steps.findIndex((kept) => kept >= step);
  const marked = (step: ReplayFile["steps"][number], i: number) => ({
    ...step,
    gap_before: i > 0 && steps[i] - steps[i - 1] > 1,
  });
  const moved = (item: ReplayFile["vips"][number]["lineups"][number]) => ({
    ...item,
    from_step: to(item.from_step),
  });
  const renumbered = (
    point: ReplayFile["vips"][number]["turning_points"][number],
  ) => ({ ...point, step: to(point.step) });
  const trimmed = (player: ReplayFile["players"][string]) => ({
    ...player,
    points: cut(player.points),
    status: cut(player.status),
  });
  return {
    ...source,
    steps: cut(source.steps).map(marked),
    players: Object.fromEntries(
      Object.entries(source.players).map(([key, player]) => [
        key,
        trimmed(player),
      ]),
    ),
    vips: source.vips.map((vip) => ({
      ...vip,
      points: cut(vip.points),
      rank: cut(vip.rank),
      lineups: vip.lineups.map(moved).filter((item) => item.from_step >= 0),
      turning_points: vip.turning_points
        .filter((point) => steps.includes(point.step))
        .map(renumbered),
    })),
  };
}

const NAMES = [
  "maple_run",
  "koiPond22",
  "brassline",
  "otter_dusk",
  "vellum9",
  "quietharbor",
  "fernwick",
  "cobalt_jay",
  "tin_lantern",
  "moss_index",
];

function cast(w: World, count: number): Entry[] {
  const taken = new Set<Entry>();
  // One that swings across the line, one cashing throughout, one that never gets there.
  const swings = pick(w, taken, (r, item) => {
    const kinds = turningPoints(w, item).map((point) => point.kind);
    return (
      r.end > 0 &&
      r.low < -6 &&
      kinds.includes("out_of_cash") &&
      kinds.filter((kind) => kind === "into_cash").length >= 2
    );
  });
  const safe = pick(w, taken, (r) => r.low >= 0 && r.end > 10);
  const never = pick(w, taken, (r) => r.high < 0);
  const rest = Array.from({ length: Math.max(0, count - 4) }, () =>
    pick(w, taken, () => true),
  );
  const cast3 = [swings, safe, never];
  return count <= 3 ? cast3 : [...cast3, near(w, swings), ...rest];
}

/** The live file of a contest still running: the steps so far, as relomy/dk_results#495 writes it. */
function stillRunning(source: ReplayFile, last: number) {
  const soFar = keep(
    source,
    Array.from({ length: last + 1 }, (_, step) => step),
  );
  return { ...soFar, live: true, completed_at: null, ends_final: false };
}

/** Moves a file to another day, so that it matches a mock snapshot's contest. */
function startingAt<T extends ReplayFile>(source: T, start: string): T {
  const by = Date.parse(start) - START;
  const moved = (at: string) =>
    new Date(Date.parse(at) + by).toISOString().replace(".000Z", "Z");
  return {
    ...source,
    start_time: moved(source.start_time),
    steps: source.steps.map((step) => ({ ...step, at: moved(step.at) })),
    players: Object.fromEntries(
      Object.entries(source.players).map(([key, player]) => [
        key,
        { ...player, game_start: moved(player.game_start) },
      ]),
    ),
  };
}

/**
 * The live files. `300400` is the contest of the `live-mock-crowd` snapshot, with its VIPs, so that Live links
 * to it. The last has seen its contest end while the finished replay is still to come.
 */
function liveFiles(w: World): Record<string, ReplayFile> {
  const [swings, safe, never] = cast(w, 3);
  const crowd = file(w, [safe, swings, never], {
    id: "300400",
    name: "NFL $50 Double Up [Single Entry]",
    vips: NAMES,
    hides: true,
  });
  const keys = ["c23", "c95", "c111"];
  crowd.vips = crowd.vips.map((vip, i) => ({ ...vip, entry_key: keys[i] }));
  const ten = file(w, cast(w, 10), {
    id: "900000004",
    name: "NFL $5 Double Up, 10 friends",
    vips: NAMES,
    hides: false,
  });
  const ended = file(w, cast(w, 3), {
    id: "900000005",
    name: "NFL $25 Double Up",
    vips: NAMES,
    hides: true,
  });
  return {
    "300400": startingAt(stillRunning(crowd, 56), "2026-10-04T17:00:00Z"),
    "900000004": stillRunning(ten, 56),
    "900000005": { ...ended, live: true },
  };
}

/** The same play spread over four days of golf, 32 updates a day, with golfers for players. */
function overFourDays(source: ReplayFile): ReplayFile {
  const DAY_STEPS = 32;
  // Play starts at 10 AM in New York, with an update every 15 minutes.
  const moved = (step: number) =>
    START -
    3 * 3_600_000 +
    Math.floor(step / DAY_STEPS) * 24 * 3_600_000 +
    (step % DAY_STEPS) * 3 * STEP_MS;
  const at = (step: number) =>
    new Date(moved(step)).toISOString().replace(".000Z", "Z");
  const golfer = (i: number) =>
    `${FIRST[(i * 3) % FIRST.length]} ${LAST[(i * 5) % LAST.length]}`;
  const names = new Map(
    Object.keys(source.players).map((key, i) => [key, golfer(i)]),
  );
  return {
    ...source,
    sport: "golf",
    start_time: at(0),
    completed_at: at(source.steps.length - 1),
    steps: source.steps.map((step, i) => ({ ...step, at: at(i) })),
    players: Object.fromEntries(
      Object.entries(source.players).map(([key, player]) => [
        key,
        {
          ...player,
          name: names.get(key) ?? player.name,
          position: "G",
          team: "",
          game_start: at(0),
        },
      ]),
    ),
    vips: source.vips.map((vip) => ({
      ...vip,
      lineups: vip.lineups.map((item) => ({
        ...item,
        slots: item.slots.map((slot) => ({ ...slot, slot: "G" })),
      })),
      turning_points: vip.turning_points.map((point) => ({
        ...point,
        player: point.player && {
          ...point.player,
          name: names.get(point.player.player_key) ?? point.player.name,
        },
      })),
    })),
  };
}

/** A golf contest over several days, one with no VIPs, and one the feed picked up 25 minutes late. */
function finishedExtras(w: World): Record<string, ReplayFile> {
  const golf = file(w, cast(w, 3), {
    id: "900000006",
    name: "GOLF $20 Four Day Double Up",
    vips: NAMES,
    hides: false,
  });
  const empty = file(w, [], {
    id: "900000007",
    name: "NFL $10 Double Up",
    vips: NAMES,
    hides: false,
  });
  const late = file(w, cast(w, 3), {
    id: "900000008",
    name: "NFL Late Start Double Up",
    vips: NAMES,
    hides: true,
  });
  const picked = keep(
    late,
    Array.from({ length: STEPS - 5 }, (_, step) => step + 5),
  );
  // The producer has nothing to compare a file's first step with, so no turning point there.
  for (const vip of picked.vips) {
    vip.turning_points = vip.turning_points.filter((point) => point.step > 0);
  }
  return {
    "900000006": overFourDays(golf),
    "900000007": empty,
    "900000008": picked,
  };
}

export function replayFiles(): Record<string, ReplayFile> {
  const w = world(20261220);
  const three = file(w, cast(w, 3), {
    id: "900000001",
    name: "NFL Double Up",
    vips: NAMES,
    hides: true,
  });
  const ten = file(w, cast(w, 10), {
    id: "900000002",
    name: "NFL $5 Double Up, 10 friends",
    vips: NAMES,
    hides: false,
  });
  // Stops at 9:40 PM, misses 2:30 to 3:05, has no entry count, and ends with its first VIP level: the
  // entry that sets the cash line there.
  const stop = 104;
  const atLine = w.field.find((item) => item.points[stop] === w.cashLine[stop]);
  if (!atLine) throw new Error("No lineup on the cash line.");
  const stops = keep(
    file(w, [atLine, ...cast(w, 3).slice(1)], {
      id: "900000003",
      name: "NFL Late Feed Double Up",
      vips: NAMES,
      hides: true,
    }),
    Array.from({ length: stop + 1 }, (_, step) => step).filter(
      (step) => step <= 18 || step >= 25,
    ),
  );
  return {
    ...liveFiles(w),
    "900000001": three,
    "900000002": ten,
    "900000003": {
      ...stops,
      completed_at: null,
      ends_final: false,
      entry_count: null,
    },
    ...finishedExtras(w),
  };
}
