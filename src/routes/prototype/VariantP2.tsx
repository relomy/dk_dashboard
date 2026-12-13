// PROTOTYPE (throwaway): P = a compact Players-tab version of H's card. One ~42px line per player with a
// header row (OWN / PTS / VAL); tap a row to expand H's line 2 and 3 plus the VIPs who hold the player.
// Reuses H's atoms (chip hues, capped ownership cell, value pill states, Detail).
import { useState } from "react";
import { GameStatusDot, VipAvatars } from "../../components/live/atoms";
import { cn } from "@/lib/utils";
import { chipClass } from "./colorH";
import { shownFp, type Sport } from "./dataG";
import type { PPlayer } from "./dataP";
import { Num } from "./Num";
import { classifyValueTier } from "../../lib/playerPresentation";
import { pillOf, type Pill } from "./pillH";
import { Detail, Own } from "./VariantH";

const MAX_DOTS = 3;
const noHref = () => "";
const COLS = "w-11 shrink-0";
const PTS = "w-10 shrink-0 text-right";
const VAL = "ml-3 w-8 shrink-0 text-right";
const TIER = {
  elite: "text-value-great",
  strong: "text-value-good",
  medium: "text-value-mid",
  low: "text-value-poor",
  unknown: "text-muted-foreground",
} as const;

/** Plain number, no box; the tier shows in the text colour only. */
function ValText({ pill }: { pill: Pill }) {
  if (pill.kind === "hidden") return <span className={VAL} />;
  const tier = classifyValueTier(
    pill.kind === "pace" ? pill.tierOf : pill.value,
  );
  return (
    <Num
      className={cn(
        VAL,
        "text-sm",
        pill.kind === "none" ? "text-muted-foreground" : TIER[tier],
      )}
    >
      {pill.value.toFixed(1)}
    </Num>
  );
}

/** Live pulses green, not started is hollow grey, final shows nothing. */
function StatusDot({ status }: { status: PPlayer["status"] }) {
  if (status === "final") return null;
  if (status === "pre-game") {
    return (
      <span
        aria-hidden="true"
        className="inline-flex size-1.5 shrink-0 rounded-full border border-muted-foreground/70"
      />
    );
  }
  return (
    <span aria-hidden="true" className="relative inline-flex size-1.5 shrink-0">
      <span className="absolute inline-flex size-full animate-ping rounded-full bg-game-in-progress opacity-60" />
      <span className="relative inline-flex size-1.5 rounded-full bg-game-in-progress" />
    </span>
  );
}

/** Overlapping VIP dots (the Players tab's small avatars), capped, with a "+n" for the rest. */
function Holders({ p }: { p: PPlayer }) {
  if (p.vips.length === 0) return null;
  const extra = p.vips.length - MAX_DOTS;
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      <VipAvatars vips={p.vips.slice(0, MAX_DOTS)} hrefFor={noHref} small />
      {extra > 0 ? (
        <Num className="text-[10px] text-muted-foreground">{`+${extra}`}</Num>
      ) : null}
    </span>
  );
}

function Row({
  p,
  sport,
  open,
  onToggle,
}: {
  p: PPlayer;
  sport: Sport;
  open: boolean;
  onToggle: () => void;
}) {
  const chip = chipClass(sport, p.slot);
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex h-[42px] w-full items-center gap-1.5 px-3 text-left"
      >
        <span
          className={cn(
            "w-9 shrink-0 truncate rounded-sm border text-center text-[11px] font-semibold",
            chip ?? "border-transparent text-muted-foreground",
          )}
        >
          {p.slot}
        </span>
        <span
          className={cn(
            "flex min-w-0 flex-1 items-center gap-1.5 text-sm font-medium",
            p.status === "final" && "text-muted-foreground",
          )}
        >
          <StatusDot status={p.status} />
          <span className="truncate">{p.name}</span>
          <Holders p={p} />
        </span>
        <span className={COLS}>
          <Own own={p.own} />
        </span>
        <Num className={cn(PTS, "text-sm font-semibold")}>
          {p.status === "pre-game" ? "–" : p.fp.toFixed(1)}
        </Num>
        <ValText pill={pillOf(p)} />
      </button>
      {open ? (
        <div className="space-y-1 bg-card/60 px-3 py-2">
          <div className="text-[11px] text-muted-foreground">
            Score <Num className="text-foreground">{shownFp(p)}</Num> pts
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            {p.matchup ? <span>{p.matchup}</span> : null}
            {p.clock ? (
              <>
                {p.matchup ? <span aria-hidden="true">·</span> : null}
                <GameStatusDot status={p.status} />
                {p.clockLabel ? <span>{p.clockLabel}</span> : null}
                <Num>{p.clock}</Num>
              </>
            ) : null}
          </div>
          <div className="text-[11px] text-muted-foreground">{p.stats}</div>
          <Detail p={p} pill={pillOf(p)} />
          <div className="text-[11px] text-muted-foreground">
            {p.vips.length ? (
              <>
                On:{" "}
                <span className="text-foreground">
                  {p.vips.map((v) => v.name).join(", ")}
                </span>
              </>
            ) : (
              "No VIPs"
            )}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function VariantP2({
  players,
  sport,
}: {
  players: PPlayer[];
  sport: Sport;
}) {
  const [openName, setOpenName] = useState<string | null>(null);
  const head = "text-right";
  return (
    <ul
      aria-label="Players"
      className="divide-y divide-border/50 overflow-hidden rounded-lg border"
    >
      <li className="flex items-center gap-1.5 bg-card px-3 py-1.5 text-[10px] tracking-wider text-muted-foreground uppercase">
        <span className="w-9 shrink-0" />
        <span className="min-w-0 flex-1">Player</span>
        <span className={cn(COLS, head)}>Own</span>
        <span className={PTS}>Pts</span>
        <span className={VAL}>Val</span>
      </li>
      {players.map((p) => (
        <Row
          key={p.name}
          p={p}
          sport={sport}
          open={openName === p.name}
          onToggle={() => setOpenName(openName === p.name ? null : p.name)}
        />
      ))}
    </ul>
  );
}
