// PROTOTYPE (throwaway): variants of one player-row design shared by
// Players / VIPs / Trains, on a dev-only route, switched via ?variant=A|B|C|D|E|F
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

const VARIANTS = {
  A: { name: "Players row reused", Component: VariantA },
  B: { name: "One-line row", Component: VariantB },
  C: { name: "Fixed rich card", Component: VariantC },
  D: { name: "One line + table header", Component: VariantD },
  E: { name: "Polished two-line card", Component: VariantE },
  F: { name: "Two-line + matchup", Component: VariantF },
} as const;
type Key = keyof typeof VARIANTS;

export default function PrototypePlayerRow() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("variant") ?? "A";
  const current: Key = raw in VARIANTS ? (raw as Key) : "A";
  const mode: Mode = params.get("state") === "live" ? "live" : "final";
  const players = playersFor(mode);
  const { Component } = VARIANTS[current];
  const update = (next: { variant?: string; state?: Mode }) =>
    setParams(
      { variant: next.variant ?? current, state: next.state ?? mode },
      { replace: true },
    );
  return (
    <div className="mx-auto min-h-screen max-w-[390px] bg-background p-3 pb-24 text-foreground">
      <h1 className="mb-1 text-sm font-semibold">
        Prototype: player row ({mode} NBA lineup)
      </h1>
      <p className="mb-3 text-[11px] text-muted-foreground">
        Total <Num>{players.reduce((s, p) => s + p.points, 0).toFixed(2)}</Num>{" "}
        · tap rows in A, B and D to expand
      </p>
      <Component players={players} />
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
