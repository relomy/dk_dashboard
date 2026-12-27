import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { formatPoints, formatSigned } from "../../lib/format";
import { marginWord } from "../../lib/panel";
import {
  reasonText,
  type LineupSlotDiff,
  type SummaryVip,
} from "../../lib/shifts";
import { PANEL_MOOD } from "../live/presentation";
import { PATH_TEXT } from "./shiftText";
import type { NamedVip } from "./SummaryTracks";
import { rankMoveText, summaryMood } from "./summaryText";

/** The players behind a VIP's row: who scored or was revealed since `since`, with any new stats line. */
export function SummaryPlayers({
  vip,
  since,
}: {
  vip: SummaryVip;
  since: string;
}) {
  if (vip.players.length === 0)
    return (
      <p className="text-[13px] leading-6 text-muted-foreground">
        No players scored since {since}
      </p>
    );
  return (
    <div className="text-[13px]">
      <p className="flex justify-between gap-3 leading-6 text-muted-foreground">
        <span>Players since {since}</span>
        {vip.playersTotal === null ? null : (
          <span>{formatPoints(vip.playersTotal)}</span>
        )}
      </p>
      <ul>
        {vip.players.map((player) => (
          <Player key={player.key} player={player} />
        ))}
      </ul>
    </div>
  );
}

function Player({ player }: { player: LineupSlotDiff }) {
  return (
    <li className="py-0.5">
      <p className="flex items-center justify-between gap-3 leading-5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate">{player.name}</span>
          {player.locked.from ? (
            <Badge variant="outline">Revealed</Badge>
          ) : null}
        </span>
        <b className="shrink-0 font-semibold">
          {player.pointsMove === null
            ? null
            : player.pointsMove === 0
              ? formatPoints(0)
              : formatSigned(player.pointsMove)}
        </b>
      </p>
      {player.stats?.to ? (
        <p className="truncate text-xs text-muted-foreground">
          {player.stats.to}
        </p>
      ) : null}
    </li>
  );
}

/** A crossed VIP's rank and earlier margin: the row under them gives the reason instead. */
function wasText(vip: SummaryVip): string {
  return [
    vip.margin.from === null ? null : `was ${marginWord(vip.margin.from)}`,
    rankMoveText(vip),
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The phone's detail, under its row. */
export function RowDetail({ vip, since }: { vip: NamedVip; since: string }) {
  return (
    <section aria-label={`${vip.name} detail`} className="pr-4 pb-3 pl-[51px]">
      {vip.path ? (
        <p className="pb-1 text-[13px] text-muted-foreground">{wasText(vip)}</p>
      ) : null}
      <SummaryPlayers vip={vip} since={since} />
    </section>
  );
}

function statusText(vip: SummaryVip): string | null {
  if (vip.path) return PATH_TEXT[vip.path];
  if (vip.margin.to === null) return null;
  return vip.cashing ? "Cashing" : "Not cashing";
}

/** The desktop's tinted panel at the right of the rows. */
export function SummaryPanel({ vip, since }: { vip: NamedVip; since: string }) {
  const mood = summaryMood(vip);
  const reason = vip.shifted ? reasonText(vip) : `No change since ${since}`;
  return (
    <section
      aria-label={`${vip.name} detail`}
      className={cn("rounded-xl p-5", PANEL_MOOD[mood])}
    >
      <div className="flex items-start gap-3">
        <p
          className={cn(
            "font-semibold",
            mood === "cashing" && "text-cashing",
            mood === "not-cashing" && "text-non-cashing",
          )}
        >
          {statusText(vip)}
        </p>
        <h2 className="ml-auto min-w-0 truncate font-medium">{vip.name}</h2>
      </div>
      {vip.margin.to === null ? null : (
        <p className="mt-1 text-[44px] leading-[52px] font-[650] tracking-[-0.045em]">
          {marginWord(vip.margin.to)}
        </p>
      )}
      <p className="text-[13px] text-(--panel-dim)">
        {vip.shifted ? wasText(vip) : rankMoveText(vip)}
      </p>
      {reason ? (
        <p className="mt-3 border-t pt-2.5 text-(--panel-dim)">{reason}.</p>
      ) : null}
      <div className="mt-3 border-t pt-2">
        <SummaryPlayers vip={vip} since={since} />
      </div>
    </section>
  );
}
