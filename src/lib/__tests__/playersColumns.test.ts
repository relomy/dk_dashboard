import { describe, expect, it } from "vitest";
import { playersColumns } from "../../components/live/playersColumns";
import assumedCutGolden from "../../../contract/goldens/golf_assumed_cut.json";
import golfGolden from "../../../contract/goldens/golf.json";
import nflGolden from "../../../contract/goldens/nfl_mid_slate.json";
import { buildLiveModel } from "../liveModel";
import { asSupportedSnapshot } from "./supportedSnapshot";

function columnsOf(raw: unknown, sport: string) {
  const result = buildLiveModel(asSupportedSnapshot(raw), sport);
  if (result.kind !== "ready") throw new Error(`${sport} is not renderable`);
  return playersColumns(result.model.liveGolf);
}

function summary(columns: ReturnType<typeof playersColumns>) {
  return {
    headers: columns.map((column) => column.header),
    phone: columns.map((column) => [column.key, column.phone]),
  };
}

const TAIL = ["Game", "Salary", "Own", "Pts", "Value", "VIPs"];

describe("playersColumns", () => {
  it("lists a non-golf sport's table", () => {
    const { headers, phone } = summary(columnsOf(nflGolden, "nfl"));
    expect(headers).toEqual(["Pos", "Player", ...TAIL]);
    expect(phone).toEqual([
      ["pos", "line"],
      ["player", "grid"],
      ["game", "open"],
      ["salary", "open"],
      ["own", "grid"],
      ["points", "grid"],
      ["value", "grid"],
      ["vips", "none"],
    ]);
  });

  it("lists golf's table with the Cut chance while a cut is in play", () => {
    const { headers, phone } = summary(columnsOf(assumedCutGolden, "golf"));
    expect(headers).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Thru",
      "Cut %",
      "Win %",
      "Top-10 %",
      ...TAIL,
    ]);
    expect(phone.slice(0, 7)).toEqual([
      ["pos", "line"],
      ["player", "grid"],
      ["to-par", "none"],
      ["thru", "none"],
      ["makeCutPct", "open"],
      ["winPct", "none"],
      ["top10Pct", "none"],
    ]);
  });

  it("lists golf's table without the Cut chance when no cut is in play", () => {
    const { headers } = summary(columnsOf(golfGolden, "golf"));
    expect(headers).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Thru",
      "Win %",
      "Top-10 %",
      ...TAIL,
    ]);
  });

  it("keeps golf's columns on a golf sport whose rows carry no Live golf", () => {
    const raw = structuredClone(golfGolden);
    for (const player of raw.sports.golf.players) {
      delete (player as { live_golf?: unknown }).live_golf;
    }
    const { headers } = summary(columnsOf(raw, "golf"));
    expect(headers).toEqual([
      "Pos",
      "Player",
      "To Par",
      "Thru",
      "Win %",
      "Top-10 %",
      ...TAIL,
    ]);
  });
});
