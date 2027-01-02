import { screen, within } from "@testing-library/react";
import { contest, tie, type Row } from "./myContestsTestKit";

const entries: Row[] = [
  { name: "top", rank: 1, points: 200, payout_cents: 10_000 },
  { name: "second", rank: 2, points: 190, payout_cents: null },
  ...tie(3, ["tieA", "tieB", "Friend", "tieC", "tieD", "tieE"], 150),
  { name: "ninth", rank: 9, points: 100, payout_cents: 0 },
  ...tie(10, ["q1", "q2", "q3", "q4"], 90),
  ...tie(14, ["r1", "r2", "r3", "r4", "r5"], 80),
];

export const results = {
  schema_version: 1,
  contests: [
    contest("c1", "NFLSHOWDOWN", "Big Tie", "2026-12-20T17:00:00Z", entries, 5),
    contest(
      "c2",
      "NFL",
      "No Entry",
      "2026-12-20T17:00:00Z",
      entries.slice(0, 2),
      1,
    ),
    contest("c3", "NFL", "Unknown Paid", "2026-12-20T17:00:00Z", entries, null),
  ],
};

/** The full table, apart from the picture above it. */
export const table = async () => within(await screen.findByRole("table"));
export const picture = async () =>
  within(
    await screen.findByRole("list", { name: "Entries around the cash line" }),
  );
export const search = () => screen.getByLabelText("Find a name");
