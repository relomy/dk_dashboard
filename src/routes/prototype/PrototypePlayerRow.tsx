// PROTOTYPE (throwaway): variants of one player-row design shared by
// Players / VIPs / Trains, on a dev-only route, switched via ?variant=A|B|C|D|E|F|G|H|P
// and ?state=live|final (default final).
// Typography rule for all variants: numbers in mono, words (slot, names, labels) in sans.
import { useSearchParams } from "react-router-dom";
import { playersFor, type Mode } from "./data";
import { Num } from "./Num";
import { Switcher } from "./Switcher";
import { VariantA, VariantB, VariantC } from "./VariantsABC";
import { VariantD } from "./VariantD";
import { VariantE } from "./VariantE";
import { VariantF } from "./VariantF";
import { VariantG } from "./VariantG";
import { VariantH } from "./VariantH";
import { VariantP } from "./VariantP";
import { VariantP2 } from "./VariantP2";
import { poolForP } from "./dataP";
import { SwitcherH } from "./SwitcherH";
import { playersForH } from "./dataH";
import { SwitcherG } from "./SwitcherG";
import {
  COLORS,
  SPORTS,
  playersForSport,
  type ColorMode,
  type Sport,
} from "./dataG";

const VARIANTS = {
  A: { name: "Players row reused", Component: VariantA },
  B: { name: "One-line row", Component: VariantB },
  C: { name: "Fixed rich card", Component: VariantC },
  D: { name: "One line + table header", Component: VariantD },
  E: { name: "Polished two-line card", Component: VariantE },
  F: { name: "Two-line + matchup", Component: VariantF },
  G: { name: "F + fixes, sport and colour", Component: VariantF },
  H: { name: "G + chips, expand, pace value", Component: VariantF },
  P: { name: "Players-tab compact row (H atoms)", Component: VariantF },
  P2: { name: "P with plain VAL numbers and status dot", Component: VariantF },
} as const;
type Key = keyof typeof VARIANTS;

export default function PrototypePlayerRow() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("variant") ?? "A";
  const current: Key = raw in VARIANTS ? (raw as Key) : "A";
  const mode: Mode = params.get("state") === "live" ? "live" : "final";
  const sport: Sport = SPORTS.find((s) => s === params.get("sport")) ?? "nba";
  const color: ColorMode =
    COLORS.find((c) => c === params.get("color")) ?? "none";
  const width = params.get("w") === "360" ? 360 : 390;
  const isG = current === "G";
  const isH = current === "H";
  const isP = current === "P" || current === "P2";
  const pPlayers = poolForP(sport, mode);
  const gPlayers = playersForSport(sport, mode);
  const hPlayers = playersForH(sport, mode);
  const players = playersFor(mode);
  const total = isP
    ? pPlayers.reduce((s, p) => s + p.fp, 0)
    : isH
      ? hPlayers.reduce((s, p) => s + p.fp, 0)
      : isG
        ? gPlayers.reduce((s, p) => s + p.fp, 0)
        : players.reduce((s, p) => s + p.points, 0);
  const { Component } = VARIANTS[current];
  const update = (next: {
    variant?: string;
    state?: Mode;
    sport?: Sport;
    color?: ColorMode;
    w?: number;
  }) =>
    setParams(
      {
        variant: next.variant ?? current,
        state: next.state ?? mode,
        sport: next.sport ?? sport,
        color: next.color ?? color,
        w: String(next.w ?? width),
      },
      { replace: true },
    );
  return (
    <div
      style={{ maxWidth: width }}
      className="mx-auto min-h-screen bg-background p-3 pb-24 text-foreground"
    >
      <h1 className="mb-1 text-sm font-semibold">
        Prototype: player row ({mode} {sport} lineup)
      </h1>
      <p className="mb-3 text-[11px] text-muted-foreground">
        Total <Num>{total.toFixed(2)}</Num> · tap rows in A, B and D to expand
      </p>
      {current === "P2" ? (
        <VariantP2 players={pPlayers} sport={sport} />
      ) : isP ? (
        <VariantP players={pPlayers} sport={sport} />
      ) : isH ? (
        <VariantH players={hPlayers} sport={sport} />
      ) : isG ? (
        <VariantG players={gPlayers} sport={sport} color={color} />
      ) : (
        <Component players={playersFor(mode)} />
      )}
      {isH || isP ? (
        <SwitcherH sport={sport} width={width} onChange={update} />
      ) : null}
      {isG ? (
        <SwitcherG
          sport={sport}
          color={color}
          width={width}
          onChange={update}
        />
      ) : null}
      <Switcher
        keys={Object.keys(VARIANTS)}
        label={VARIANTS[current].name}
        current={current}
        mode={mode}
        onChange={(variant) => update({ variant })}
        onMode={(state) => update({ state })}
      />
    </div>
  );
}
