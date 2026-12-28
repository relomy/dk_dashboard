// Writes the three synthetic crowd fixtures in public/mock/snapshots (see PRODUCER_FIXTURE.md). They are
// not producer captures: every name is invented and every score comes from a seeded generator.
//
//   node --import tsx scripts/fixtures/make-crowd-fixture.ts
import { readFileSync, writeFileSync } from "node:fs";

const DIR = "public/mock/snapshots";
const BASE = `${DIR}/live-mock-nfl-live-card.json`;
const ROWS = 500;

/* oxlint-disable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment, typescript/no-unsafe-call, typescript/no-unsafe-argument, typescript/no-unsafe-return -- reshapes raw JSON */

interface Vip {
  name: string;
  points: number;
  pmr: number;
  /** Its rank when the standings do not reach it. */
  rank?: number;
}

interface Scenario {
  file: string;
  field: number;
  cashRank: number;
  cashPoints: number;
  vips: Vip[];
  /** Entries tied on one score and lineup. */
  trains: Array<{ points: number; pmr: number; size: number; vip: number }>;
  /** A score for one of the rest, at or above the line or below it. */
  draw: (random: () => number, cashing: boolean) => number;
  /** A few scores far above the rest, which the phone's crowd zooms past. */
  outliers?: number[];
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

const normal = (random: () => number) =>
  Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(2 * Math.PI * random());
const cents = (value: number) => Math.round(value * 100) / 100;

const FIRST =
  "amber birch cedar delta ember fjord gale harbor iris juniper kestrel lumen".split(
    " ",
  );
const LAST = "fox finch otter lynx heron badger wren marten ibis stoat".split(
  " ",
);
const invented = (index: number) =>
  `${FIRST[index % FIRST.length]}_${LAST[Math.floor(index / FIRST.length) % LAST.length]}${index}`;

const VIP_NAMES = ["maple_run", "koiPond22", "brassline"];

const scenarios: Scenario[] = [
  {
    file: "live-mock-crowd.json",
    field: ROWS,
    cashRank: 100,
    cashPoints: 128.02,
    vips: [
      { name: VIP_NAMES[0], points: 141.3, pmr: 480 },
      { name: VIP_NAMES[1], points: 128.02, pmr: 510 },
      { name: VIP_NAMES[2], points: 127.1, pmr: 540 },
    ],
    trains: [
      { points: 141.3, pmr: 480, size: 24, vip: 0 },
      { points: 116.4, pmr: 540, size: 18, vip: 2 },
      { points: 128.02, pmr: 510, size: 6, vip: 1 },
    ],
    draw: (random, cashing) =>
      cashing
        ? 128.02 + Math.abs(normal(random)) * 14 + 0.05
        : 128.02 - Math.abs(normal(random) * 17 + 14) - 0.05,
  },
  {
    file: "live-mock-crowd-top500.json",
    field: 4900,
    cashRank: 1100,
    cashPoints: 128.02,
    vips: [
      { name: VIP_NAMES[0], points: 158.6, pmr: 420 },
      { name: VIP_NAMES[1], points: 131.4, pmr: 450, rank: 980 },
      { name: VIP_NAMES[2], points: 112.2, pmr: 480, rank: 2960 },
    ],
    trains: [{ points: 158.6, pmr: 420, size: 31, vip: 0 }],
    draw: (random) => 147 + Math.abs(normal(random)) * 11,
  },
  {
    file: "live-mock-crowd-outliers.json",
    field: ROWS,
    cashRank: 100,
    cashPoints: 128.02,
    vips: [
      { name: VIP_NAMES[0], points: 141.3, pmr: 480 },
      { name: VIP_NAMES[1], points: 128.02, pmr: 510 },
      { name: VIP_NAMES[2], points: 127.1, pmr: 540 },
      { name: "tallgrass", points: 196.4, pmr: 390 },
      { name: "dockside9", points: 119.6, pmr: 450 },
      { name: "nightjar", points: 98.2, pmr: 420 },
      // Above the zoom, so the button has a hidden VIP to report.
      { name: "skylark9", points: 251.2, pmr: 360 },
    ],
    trains: [
      { points: 141.3, pmr: 480, size: 24, vip: 0 },
      { points: 116.4, pmr: 540, size: 18, vip: 2 },
    ],
    draw: (random, cashing) =>
      cashing
        ? 128.02 + Math.abs(normal(random)) * 14 + 0.05
        : 128.02 - Math.abs(normal(random) * 17 + 14) - 0.05,
    outliers: [281.4, 262.9],
  },
];

type Row = Record<string, unknown>;
const merged = (row: Row, over: Row): Row => ({ ...row, ...over });

/** The standings rows, best first, and the train each entry rides. */
function standings(scenario: Scenario, random: () => number) {
  const { vips, trains, cashPoints, cashRank, field } = scenario;
  const floor = 147;
  const listed = vips.filter((vip) => vip.rank === undefined);
  const entries: Array<{ points: number; vip?: Vip; train?: number }> =
    listed.map((vip) => {
      const train = trains.findIndex((t) => vips[t.vip] === vip);
      return { points: vip.points, vip, train: train < 0 ? undefined : train };
    });
  trains.forEach((train, index) => {
    const riding = entries.filter((e) => e.train === index).length;
    for (let i = riding; i < train.size; i++)
      entries.push({ points: train.points, train: index });
  });
  for (const points of scenario.outliers ?? []) entries.push({ points });
  // Exactly `cashRank` entries at or above the line, when the rows reach below it.
  let paid = entries.filter((e) => e.points >= cashPoints).length;
  while (entries.length < ROWS) {
    const cashing = field > ROWS || paid < cashRank;
    const points = cents(scenario.draw(random, cashing));
    if (field > ROWS && points < floor) continue;
    if (cashing) paid++;
    entries.push({ points });
  }
  return entries.sort((a, b) => b.points - a.points);
}

function build(scenario: Scenario) {
  const random = seeded(326);
  const snapshot: any = JSON.parse(readFileSync(BASE, "utf8"));
  const contest = snapshot.sports.nfl.contests[0];
  const lineups = contest.vip_lineups;
  const { cashPoints, cashRank } = scenario;
  const rank = (points: number, all: Array<{ points: number }>) =>
    1 + all.filter((e) => e.points > points).length;

  const entries = standings(scenario, random);
  const keys = entries.map((_, index) => `c${index + 1}`);
  contest.standings = entries.map((entry, index) => {
    const cashing = entry.points >= cashPoints;
    return {
      entry_key: keys[index],
      is_cashing: cashing,
      is_vip: entry.vip !== undefined,
      ownership_remaining_total_pct: cents(20 + random() * 80),
      payout_cents: cashing ? 10000 : null,
      pmr:
        entry.train === undefined
          ? 30 * Math.floor(random() * 19)
          : scenario.trains[entry.train].pmr,
      points: entry.points,
      rank: rank(entry.points, entries),
      remaining_salary: 6000,
      username: entry.vip?.name ?? invented(index),
    };
  });

  const vips = scenario.vips.map((vip, index) => {
    const row = entries.findIndex((entry) => entry.vip === vip);
    return {
      ...vip,
      key: row < 0 ? `v${index + 1}` : keys[row],
      rank: vip.rank ?? rank(vip.points, entries),
    };
  });
  const identity = (vip: (typeof vips)[number]) => ({
    display_name: vip.name,
    entry_key: vip.key,
    vip_entry_key: vip.key,
  });
  contest.vip_lineups = vips.map((vip, index) => ({
    ...identity(vip),
    players_live: lineups[index % lineups.length].players_live,
    pmr: vip.pmr,
    points: vip.points,
    rank: vip.rank,
  }));
  contest.train_clusters = scenario.trains.map((train, index) => {
    const riders = entries.flatMap((entry, row) =>
      entry.train === index ? [keys[row]] : [],
    );
    return {
      cluster_id: `crowd${index}`,
      cluster_rule: "salary_remaining<=40000_and_same_points_pmr",
      entry_keys: riders,
      lineup_signature: (lineups[train.vip].players_live as any[])
        .map((player) => player.player_name as string)
        .join("|"),
      pmr: train.pmr,
      points: train.points,
      rank: rank(train.points, entries),
      user_count: riders.length,
    };
  });
  contest.max_entries = scenario.field;
  contest.positions_paid = cashRank;
  contest.live_metrics.cash_line = {
    cutoff_type: "rank",
    points_cutoff: cashPoints,
    rank_cutoff: cashRank,
  };
  const { metrics } = contest;
  metrics.distance_to_cash = {
    cutoff_points: cashPoints,
    per_vip: vips.map((vip) => ({
      ...identity(vip),
      points_delta: cents(vip.points - cashPoints),
      rank_delta: cashRank - vip.rank,
    })),
  };
  for (const section of [
    metrics.ownership_summary.per_vip,
    metrics.threat.vip_vs_field_leverage,
  ])
    section.splice(
      0,
      section.length,
      ...vips.map((vip, index) =>
        merged(section[index % section.length], identity(vip)),
      ),
    );
  metrics.non_cashing.users_not_cashing = scenario.field - cashRank;
  contest.ownership_watchlist.entries = contest.standings
    .slice(0, 3)
    .map((row: any) => ({
      current_points: row.points,
      current_rank: row.rank,
      display_name: row.username,
      entry_key: row.entry_key,
      ownership_remaining_pct: row.ownership_remaining_total_pct,
      pmr: row.pmr,
    }));
  return snapshot;
}

for (const scenario of scenarios)
  writeFileSync(
    `${DIR}/${scenario.file}`,
    `${JSON.stringify(build(scenario))}\n`,
  );
