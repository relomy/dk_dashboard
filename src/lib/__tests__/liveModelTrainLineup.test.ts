import { describe, expect, it } from "vitest";
import { lineupView } from "../lineupRows";
import { contestOf, load, modelOf, type Json } from "./liveModelTestKit";

const NAMES = ["Cap", "Flex One", "Rams "];
const POOL = [
  {
    name: "Cap",
    player_key: "k-cap",
    team: "JAX",
    position: "QB",
    salary: 9800,
    game_status: "Final",
    fantasy_points: 5.68,
  },
  {
    name: "Flex One",
    player_key: "k-one",
    team: "DAL",
    position: "WR",
    salary: 7000,
    game_status: "Final",
    fantasy_points: 10,
  },
  {
    name: "Rams ",
    player_key: "k-rams",
    team: "LAR",
    position: "DST",
    salary: 3000,
    game_status: "Final",
    fantasy_points: 4,
  },
];

const slot = (s: string, name: string, extra: Json = {}): Json => ({
  slot: s,
  player_name: name,
  is_locked: false,
  ...extra,
});
const HIDDEN = { slot: "FLEX", is_locked: true };

function trainOf(cluster: Json, vips: Json[] = []) {
  const snapshot = load() as { sports: { cfb: { players: unknown } } };
  snapshot.sports.cfb.players = POOL;
  const contest = contestOf(snapshot) as Record<string, unknown>;
  contest.vip_lineups = vips;
  contest.train_clusters = [
    {
      cluster_id: "t1",
      user_count: 3,
      rank: 1,
      lineup_signature: NAMES.join("|"),
      ...cluster,
    },
  ];
  const { trains } = modelOf(snapshot);
  if (trains.availability !== "available") throw new Error("No trains");
  const [train] = trains.data.rows;
  if (!train) throw new Error("Expected a train");
  return train;
}

function rowsOf(cluster: Json) {
  const view = lineupView(trainOf(cluster).players, {
    sport: "nflshowdown",
    golf: false,
    contestState: "completed",
  });
  if (view.kind !== "rows") throw new Error("Expected rows");
  return view.groups.flatMap((group) => group.rows);
}

const salaryOf = (row: ReturnType<typeof rowsOf>[number] | undefined) =>
  row?.detail.find((item) => item.label === "Salary")?.text;

describe("a train with a structured lineup", () => {
  it("shows the Captain's chip, 1.5x points and own salary, and the others as they are", () => {
    const [cap, one, rams] = rowsOf({
      lineup: [
        slot("CPT", "Cap", { player_key: "k-cap", salary: 14700 }),
        slot("FLEX", "Flex One", { player_key: "k-one", salary: 7000 }),
        slot("FLEX", "Rams ", { salary: 3000 }),
      ],
    });

    expect(cap).toMatchObject({
      captain: true,
      chip: { label: "CPT" },
      points: "8.52",
    });
    expect(salaryOf(cap)).toBe("$14,700");
    expect(one).toMatchObject({
      captain: false,
      chip: { label: "WR" },
      points: "10.00",
    });
    expect(salaryOf(one)).toBe("$7,000");
    expect(rams).toMatchObject({ name: "Rams", points: "4.00" });
  });

  it("keeps the pool's key on a keyless slot matched by a padded name", () => {
    const [, , rams] = trainOf({
      lineup: [
        slot("CPT", "Cap"),
        slot("FLEX", "Flex One"),
        slot("FLEX", "Rams "),
      ],
    }).players;

    expect(rams).toMatchObject({
      name: "Rams",
      playerKey: "k-rams",
      points: 4,
    });
  });

  it("shows no salary for a Captain without one, and the pool's for anyone else", () => {
    const [cap, one] = trainOf({
      lineup: [slot("CPT", "Cap"), slot("FLEX", "Flex One")],
    }).players;

    expect(cap?.salary).toBeNull();
    expect(one?.salary).toBe(7000);
  });

  it("joins on player_key alone when the slot has one", () => {
    const [renamed, missed] = trainOf({
      lineup: [
        slot("FLEX", "Other spelling", { player_key: "k-one" }),
        slot("FLEX", "Cap", { player_key: "k-gone" }),
      ],
    }).players;

    expect(renamed?.points).toBe(10);
    expect(missed).toMatchObject({ points: null, playerKey: "k-gone" });
  });

  it("shows a hidden slot as locked, keeping its slot", () => {
    const train = trainOf({ lineup: [slot("CPT", "Cap"), HIDDEN] });

    expect(train.players[1]).toMatchObject({
      slot: "FLEX",
      name: "Locked 🔒",
      locked: true,
      points: null,
      salary: null,
    });
    expect(train.lineup[1]).toEqual({ label: "Locked 🔒", locked: true });
  });

  it("changes only the slot of a Classic lineup", () => {
    const named = trainOf({}).players;
    const structured = trainOf({
      lineup: [
        slot("QB", "Cap", { player_key: "k-cap", salary: 9800 }),
        slot("FLEX", "Flex One", { player_key: "k-one", salary: 7000 }),
        slot("DST", "Rams ", { player_key: "k-rams", salary: 3000 }),
      ],
    }).players;

    expect(structured.map((player) => player.slot)).toEqual([
      "QB",
      "FLEX",
      "DST",
    ]);
    // The signature trims a padded name, so it misses the pool; the structured name does not.
    for (const index of [0, 1]) {
      const filled = structured[index]?.slot;
      expect(structured[index]).toEqual({ ...named[index], slot: filled });
    }
  });

  it.each([
    ["absent", undefined],
    ["empty", []],
    ["not a list", "CPT"],
    ["missing a slot label", [{ player_name: "Cap", is_locked: false }]],
    ["missing a revealed name", [slot("CPT", "Cap"), slot("FLEX", " ")]],
  ])("reads the signature when lineup is %s", (_, lineup) => {
    const { players } = trainOf({ lineup });

    expect(players.map((player) => player.name)).toEqual([
      "Cap",
      "Flex One",
      "Rams",
    ]);
    expect(players[0]).toMatchObject({ slot: "QB", salary: 9800 });
  });

  it("counts two VIP players of one name once against a signature", () => {
    const players_live = ["k-one", "k-other"].map((player_key) => ({
      slot: "FLEX",
      player_name: "Cap",
      player_key,
    }));
    const train = trainOf({}, [{ entry_key: "v1", players_live }]);

    expect(train.vipOverlaps[0]?.shared).toBe(1);
  });

  it("counts a VIP's shared players by player_key before name", () => {
    const vips = [
      {
        entry_key: "v1",
        players_live: [
          { slot: "FLEX", player_name: "Accented", player_key: "k-one" },
          { slot: "FLEX", player_name: "Cap", player_key: "k-other" },
          { slot: "FLEX", player_name: "Rams " },
        ],
      },
    ];
    const train = trainOf(
      {
        lineup: [
          slot("CPT", "Cap", { player_key: "k-cap" }),
          slot("FLEX", "Flex One", { player_key: "k-one" }),
          slot("FLEX", "Rams "),
        ],
      },
      vips,
    );

    expect(train.vipOverlaps[0]?.shared).toBe(2);
    expect(trainOf({}, vips).vipOverlaps[0]?.shared).toBe(2);
  });
});
