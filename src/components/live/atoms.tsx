import { cn } from "@/lib/utils";
import type { GolferLiveGolf } from "../../lib/liveModel";
import type { PoolSort } from "../../lib/livePlayersQuery";
import { vipColorClass, vipInitials } from "./presentation";

export interface AvatarVip {
  key: string;
  name: string;
  index: number;
  /** The VIP has the player in their Captain slot. */
  captain: boolean;
}

/** A VIP's initials on their identity color. */
export function VipAvatar({
  name,
  index,
  className,
}: {
  name: string;
  index: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center font-bold text-vip-foreground",
        vipColorClass(index),
        className,
      )}
    >
      {vipInitials(name)}
    </span>
  );
}

/** A labelled headline number, as the VIP and Train views lead with. */
export function Stat({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: string;
}) {
  return (
    <div role="group" aria-label={label}>
      <div
        className="text-[10px] font-semibold tracking-widest text-muted-foreground uppercase"
        aria-hidden="true"
      >
        {label}
      </div>
      <div className={cn("text-2xl font-semibold tabular-nums", tone)}>
        {value}
      </div>
      {sub ? (
        <div className="text-[11px] text-muted-foreground">{sub}</div>
      ) : null}
    </div>
  );
}

/** "≈" on a golfer whose Golfer match is fuzzy, naming the DataGolf golfer it was paired with. */
export function FuzzyMatchMark({
  match,
  className,
}: {
  match: GolferLiveGolf["fuzzyMatch"] | undefined;
  className?: string;
}) {
  if (!match) return null;
  const label = match.dgName
    ? `Fuzzy match with DataGolf's ${match.dgName}`
    : "Fuzzy match";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn("shrink-0 text-muted-foreground", className)}
    >
      ≈
    </span>
  );
}

/** The arrow on the column the Players view is sorted by. */
export function SortArrow({
  active,
  dir,
}: {
  active: boolean;
  dir: PoolSort["dir"];
}) {
  if (!active) return null;
  return <span aria-hidden="true">{dir === "desc" ? " ↓" : " ↑"}</span>;
}
