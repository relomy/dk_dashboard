import { formatMoney } from "./contestDisplay";
import { formatPct } from "./format";
import { isGolfSport } from "./liveGolf";
import type {
  LiveLineupPlayer,
  LiveModel,
  LiveTrain,
  LiveVip,
} from "./liveModelTypes";
import {
  averageLineupOwnership,
  lineupOwnershipHint,
} from "./livePresentation";
import { HOLES, holesPlayed, isWithdrawn } from "./lineupRules";
import { baseSport } from "./playerCard";

// The facts strip under the panel: three figures, each with a line saying what it covers. A null value
// is shown as a dash, never as zero.

export interface Fact {
  label: string;
  value: string | null;
  sub: string | null;
  /** Set when `sub` is the cash line instead of the value's unit; the unit stays in the accessible name. */
  cashLineFor?: string;
}

const count = (value: number) => value.toLocaleString("en-US");

const fact = (label: string, value: string | null, sub: string | null) => ({
  label,
  value,
  sub,
});

const missing = (label: string, players: LiveLineupPlayer[]) =>
  fact(label, null, players.length === 0 ? "no lineup" : "not in feed");

/** Whether the projection's figure for a player is one: their final points, else a projection. */
const projected = (player: LiveLineupPlayer) =>
  player.gameStatus === "final"
    ? player.points !== null
    : player.projection !== null;

function projection(vip: LiveVip): Fact {
  const label = "Projection";
  if (vip.projectedPoints === null) return missing(label, vip.players);
  const covered = vip.players.filter(projected).length;
  return fact(
    label,
    vip.projectedPoints.toFixed(2),
    covered < vip.players.length
      ? `${covered} of ${vip.players.length} players`
      : null,
  );
}

/** Minutes a player brings to PMR, for the sports whose games have a fixed length. */
const PLAYER_MINUTES: Record<string, number> = { nfl: 60, cfb: 60, nba: 48 };

function pmr(
  model: LiveModel,
  figure: number | null,
  players: LiveLineupPlayer[],
): Fact {
  const label = "PMR";
  if (figure === null) return fact(label, null, "not in feed");
  const value = Number.isInteger(figure) ? String(figure) : figure.toFixed(1);
  if (model.contest.state === "completed")
    return fact(label, value, "all final");
  const minutes = PLAYER_MINUTES[baseSport(model.sport)];
  return fact(
    label,
    value,
    minutes === undefined || players.length === 0
      ? null
      : `of ${minutes * players.length}`,
  );
}

function ownFact(
  average: number | null,
  hint: string | null,
  known: number,
  players: LiveLineupPlayer[],
): Fact {
  const label = "Average own";
  if (average === null) return missing(label, players);
  const covers =
    known < players.length ? `, ${known} of ${players.length}` : "";
  return fact(label, `${average.toFixed(1)}%`, `${hint}${covers}`);
}

const known = (players: LiveLineupPlayer[]) =>
  players.filter((player) => player.ownershipPct !== null).length;

function vipOwn(vip: LiveVip): Fact {
  return ownFact(
    averageLineupOwnership(vip.lineupOwnershipPct, vip.players),
    lineupOwnershipHint(vip.lineupOwnershipPct, vip.players),
    known(vip.players),
    vip.players,
  );
}

/** The best score in the feed less the VIP's. */
function toFirst(model: LiveModel, vip: LiveVip): Fact {
  const label = "To first";
  if (
    vip.points === null ||
    model.standings.availability !== "available" ||
    model.standings.data.length === 0
  )
    return fact(label, null, "not in feed");
  const top = Math.max(
    vip.points,
    ...model.standings.data.map((row) => row.points ?? 0),
  );
  const behind = (top - vip.points).toFixed(2);
  return fact(label, behind, Number(behind) === 0 ? "first place" : "points");
}

/** Holes still to play today, over the golfers with live scoring. A withdrawn golfer has none. */
function holesLeft(players: LiveLineupPlayer[]): Fact {
  const label = "Holes left";
  const scored = players.filter((player) => player.liveGolf);
  if (scored.length === 0) return missing(label, players);
  const left = scored.reduce(
    (sum, player) =>
      sum + (isWithdrawn(player) ? 0 : HOLES - (holesPlayed(player) ?? 0)),
    0,
  );
  return fact(
    label,
    String(left),
    scored.length < players.length
      ? `today, ${scored.length} of ${players.length}`
      : "today",
  );
}

/** The producer cuts the standings here (dk_results `DEFAULT_STANDINGS_LIMIT`). */
export const STANDINGS_LIMIT = 500;

/**
 * Who is in a contest before it starts. The feed has no entry count, so a standings list short of the
 * producer's cut is the whole field (`entered`); otherwise only the contest's maximum may be known.
 */
export function entryCount(model: LiveModel): {
  entered: number | null;
  max: number | null;
} {
  const rows =
    model.standings.availability === "available"
      ? model.standings.data.length
      : 0;
  return {
    entered: rows > 0 && rows < STANDINGS_LIMIT ? rows : null,
    max: model.fieldSize,
  };
}

/** Before the start the panel is about the contest, not the lineup. */
function contestFacts(model: LiveModel): Fact[] {
  const { entryFeeCents, prizePoolCents, currency } = model.contest;
  const { entered, max } = entryCount(model);
  const entries = entered ?? max;
  const paid = model.contest.positionsPaid ?? model.cashLine.rank;
  const money = (amount: number) =>
    formatMoney(amount, currency, amount % 100 === 0);
  // More paid places than entries so far: the share is of a full contest instead.
  const short = paid !== null && entries !== null && paid > entries;
  const base = short ? max : entries;
  const share =
    paid === null || base === null || base === 0 || paid > base
      ? null
      : `top ${formatPct(Math.round((paid / base) * 100))}${short || entered === null ? " if full" : ""}`;
  return [
    fact(
      "Entries",
      entries === null ? null : count(entries),
      entries === null
        ? "not in feed"
        : entered === null
          ? "max entries"
          : entered === max
            ? "contest full"
            : max === null
              ? null
              : `of ${count(max)} max`,
    ),
    fact(
      "Paid",
      paid === null ? null : count(paid),
      paid === null ? "not in feed" : share,
    ),
    fact(
      "Entry",
      entryFeeCents === null ? null : money(entryFeeCents),
      entryFeeCents === null
        ? "not in feed"
        : prizePoolCents === null
          ? null
          : `${money(prizePoolCents)} in prizes`,
    ),
  ];
}

export function vipFacts(model: LiveModel, vip: LiveVip): Fact[] {
  if (model.contest.state === "upcoming") return contestFacts(model);
  if (isGolfSport(model.sport))
    return [toFirst(model, vip), holesLeft(vip.players), vipOwn(vip)];
  return [
    model.contest.state === "completed" ? toFirst(model, vip) : projection(vip),
    pmr(model, vip.pmr, vip.players),
    vipOwn(vip),
  ];
}

function ofField(model: LiveModel, train: LiveTrain): Fact {
  const label = "Of the field";
  const field = model.fieldSize;
  if (field === null || field === 0) return fact(label, null, "not in feed");
  return fact(
    label,
    `${((train.entries / field) * 100).toFixed(1)}%`,
    `${count(train.entries)} of ${count(field)}`,
  );
}

/** A train's lineup carries no producer summary, so its average is over the pool's figures. */
function trainOwn(train: LiveTrain): Fact {
  const owned = known(train.players);
  const total =
    owned === 0
      ? null
      : train.players.reduce((sum, p) => sum + (p.ownershipPct ?? 0), 0);
  return ownFact(
    averageLineupOwnership(total, train.players),
    lineupOwnershipHint(total, train.players),
    owned,
    train.players,
  );
}

export function trainFacts(model: LiveModel, train: LiveTrain): Fact[] {
  return [
    ofField(model, train),
    pmr(model, train.pmr, train.players),
    trainOwn(train),
  ];
}
