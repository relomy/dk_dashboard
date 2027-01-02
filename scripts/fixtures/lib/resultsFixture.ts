// The finished contests with a large field, for reviewing the final-standings page. Every name is
// invented and every score comes from a seeded generator.

const FIELD = 344;
const PAID = 150;
const USER = "mock";

const FIRST =
  "amber,basil,cedar,cobalt,copper,dusty,ember,fern,foggy,gravel,hazel,hollow,indigo,juniper,lunar,maple,mellow,mossy,nickel,oatmeal,pepper,plaid,quartz,rusty,salty,silver,sleepy,tidal,velvet,walnut,winter,zesty".split(
    ",",
  );
const SECOND =
  "anchor,badger,biscuit,canyon,comet,dumpling,falcon,ferry,gecko,harvest,kettle,lantern,magnet,moose,noodle,otter,paddle,pickle,pigeon,quilt,rocket,saddle,sparrow,teapot,thistle,toaster,tractor,tugboat,waffle,walrus,willow,yonder".split(
    ",",
  );
const LONG = [
  "TheUnbearableLightnessOfBenching",
  "grandmas_sunday_gravy_club",
  "WaiverWireWeatherReport",
  "three_kickers_in_a_trenchcoat",
  "MondayMorningQuarterbackpack",
  "somebody_elses_lineup_again",
];
/** The VIPs of the replay fixtures, so a contest with a replay has entries to mark. */
const VIPS = ["maple_run", "koiPond22", "brassline"];

interface Shape {
  id: string;
  sport: string;
  name: string;
  /** Scores relative to an NFL slate, such as golf's much higher ones. */
  line: number;
  spread: number;
  /** Where the user's entries finish: a position in the field, or a margin from the line. */
  mine: { at: number } | { margin: number } | { at: number[] };
  varied?: boolean;
}

const SHAPES: Shape[] = [
  shape("900000001", "NFL", "NFL Double Up", { at: 140 }),
  shape("900000008", "NFL", "NFL Late Start Double Up", { at: 156 }),
  shape("900000002", "NFL", "NFL Blowout Double Up", { margin: 40.24 }),
  shape("900000003", "NFL", "NFL Cold Streak Double Up", { margin: -40.18 }),
  {
    ...shape("900000006", "GOLF", "GOLF $20 Four Day Double Up", {
      at: [132, 140, 154],
    }),
    line: 528.5,
    spread: 26,
  },
  {
    ...shape("900000007", "NFL", "NFL $10 Play-Action", { at: 118 }),
    varied: true,
  },
  shape("900000009", "NFL", "NFL Bystander Double Up", { at: [] }),
];

function shape(
  id: string,
  sport: string,
  name: string,
  mine: Shape["mine"],
): Shape {
  return { id, sport, name, mine, line: 148.22, spread: 19 };
}

function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return state / 4_294_967_296;
  };
}

const pick = (words: string[], random: () => number) =>
  words[Math.floor(random() * words.length)] ?? "";

function inventNames(random: () => number): string[] {
  const names = new Set<string>();
  let long = 0;
  while (names.size < FIELD) {
    const first = pick(FIRST, random);
    const second = pick(SECOND, random);
    const digits = Math.floor(random() * 90) + 10;
    const styles = [
      first + second,
      `${first}_${second}`,
      first + second + digits,
      `${first[0]?.toUpperCase()}${first.slice(1)}${second[0]?.toUpperCase()}${second.slice(1)}`,
      second + digits * 9,
      `${first}.${second}`,
    ];
    if (names.size % 61 === 17 && long < LONG.length) {
      names.add(LONG[long++] ?? first);
    } else {
      names.add(pick(styles, random));
    }
  }
  return [...names];
}

/** Scores in rank order: a close pack at the line, with ties on it and around it. */
function scores({ line, spread }: Shape, random: () => number): number[] {
  const normal = () => {
    let total = 0;
    for (let i = 0; i < 6; i++) total += random();
    return (total - 3) * Math.SQRT2;
  };
  const cents = (value: number) => Math.round(value * 50) / 50;
  const near = [
    4.68, 4.52, 4.28, 4.1, 4.1, 3.84, 3.62, 3.38, 3.2, 2.88, 2.66, 2.66, 1.98,
    1.84, 1.52, 1.36, 1.36, 1.36, 1.08, 0.8, 0.52, 0.38, 0, 0, 0, 0, 0, -0.12,
    -0.36, -0.8, -0.86, -1.12, -1.28, -1.52, -1.52, -1.84, -2.12, -2.3, -2.58,
    -2.72, -3.02, -3.18, -3.42,
  ].map((margin) => cents(line + margin));
  const draw = (
    count: number,
    centre: number,
    keep: (v: number) => boolean,
  ) => {
    const drawn: number[] = [];
    while (drawn.length < count) {
      const value = cents(centre + normal() * spread);
      if (keep(value)) drawn.push(value);
    }
    return drawn.sort((a, b) => b - a);
  };
  const top = line + 4.78;
  const foot = line - 3.52;
  const high = draw(125, line + 1.8, (v) => v > top && v < line + 3 * spread);
  const low = draw(176, line - 1.2, (v) => v < foot && v > line - 2.7 * spread);
  high[0] = cents(line + 2.9 * spread);
  // Two large ties away from the line.
  high.fill(high[57] ?? top, 57, 63);
  low.fill(low[40] ?? foot, 40, 49);
  return [...high, ...near, ...low];
}

function payoutFor(rank: number, varied: boolean): number {
  if (rank > PAID) return 0;
  if (!varied) return 2000;
  const tiers: [number, number][] = [
    [1, 500],
    [2, 250],
    [3, 150],
    [5, 100],
    [10, 60],
    [25, 40],
    [60, 30],
    [100, 25],
    [125, 20],
    [136, 18],
    [140, 16],
    [145, 15],
    [PAID, 14],
  ];
  return (tiers.find(([last]) => rank <= last)?.[1] ?? 0) * 100;
}

function entries(spec: Shape) {
  const random = seeded(7);
  const names = inventNames(random);
  const points = scores(spec, random);
  const mine: number[] = [];
  if ("margin" in spec.mine) {
    const wanted = Math.round((spec.line + spec.mine.margin) * 100) / 100;
    const nearest = points.reduce(
      (best, value, index) =>
        Math.abs(value - wanted) < Math.abs((points[best] ?? 0) - wanted)
          ? index
          : best,
      0,
    );
    points[nearest] = wanted;
    points.sort((a, b) => b - a);
    mine.push(points.indexOf(wanted));
  } else {
    mine.push(...[spec.mine.at].flat());
  }
  const vips = [28, 138, 235];
  vips.forEach((at, index) => {
    names[at] = VIPS[index] ?? "";
  });
  mine.forEach((at, index) => {
    names[at] = mine.length > 1 ? `${USER} (${index + 1}/3)` : USER;
  });

  const ranks: number[] = [];
  points.forEach((value, index) => {
    ranks.push(
      index > 0 && points[index - 1] === value
        ? (ranks[index - 1] ?? 1)
        : index + 1,
    );
  });
  return points.map((value, index) => {
    const rank = ranks[index] ?? 1;
    const size = ranks.filter((other) => other === rank).length;
    let pool = 0;
    for (let at = rank; at < rank + size; at++) {
      pool += payoutFor(at, spec.varied ?? false);
    }
    return {
      name: names[index] ?? "",
      rank,
      points: value,
      payout_cents: rank <= PAID ? Math.round(pool / size) : 0,
    };
  });
}

/** One contest per state of the page, in the format of `results/recent.json`. */
export function resultsContests() {
  return SHAPES.map((spec) => ({
    contest_id: spec.id,
    sport: spec.sport,
    name: spec.name,
    start_time:
      spec.sport === "GOLF" ? "2026-12-20T15:00:00Z" : "2026-12-20T18:00:00Z",
    completed_at:
      spec.sport === "GOLF" ? "2026-12-23T22:15:00Z" : "2026-12-21T04:25:00Z",
    entry_fee_cents: spec.varied ? 1000 : 500,
    entry_count: FIELD,
    paid_places: PAID,
    is_primary: false,
    entries: entries(spec),
  }));
}
