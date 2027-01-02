import { useState } from "react";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../../hooks/useMediaQuery";
import { formatPoints, formatRank } from "../../lib/format";
import type { LiveModel } from "../../lib/liveModel";
import { summaryVips, type ShiftsComparison } from "../../lib/shifts";
import { VipAvatar } from "../live/atoms";
import { lineupName, vipName } from "./shiftText";
import { RowDetail, SummaryPanel } from "./SummaryDetail";
import { SummaryTracks, type NamedVip } from "./SummaryTracks";
import { sinceText } from "./summaryText";

/** When the comparison starts and what the line did since. */
function Heading({
  comparison: { from, to },
  moved,
  since,
}: {
  comparison: ShiftsComparison;
  moved: boolean;
  since: string;
}) {
  const before = from.cashLine.points;
  const after = to.cashLine.points;
  const change =
    before === null || after === null
      ? null
      : Math.round((after - before) * 100) / 100;
  const amber = (points: number) => (
    <b className="font-semibold text-cash-line">{formatPoints(points)}</b>
  );
  return (
    <p className="text-[13px] text-muted-foreground">
      {moved ? `Since ${since}` : `Nothing has moved since ${since}`}
      {!moved || change === null || after === null ? null : change === 0 ? (
        <> the cash line held at {amber(after)}</>
      ) : (
        <>
          {" "}
          the cash line {change > 0 ? "rose" : "fell"}{" "}
          {formatPoints(Math.abs(change))} to {amber(after)}
        </>
      )}
    </p>
  );
}

/** A completed contest: final standings, with no tracks since there is no distance to cash. */
function FinalStandings({ vips }: { vips: NamedVip[] }) {
  const ordered = [...vips].sort(
    (a, b) => (a.rank.to ?? Infinity) - (b.rank.to ?? Infinity),
  );
  return (
    <div className="space-y-2">
      <p className="text-[13px] text-muted-foreground">
        The contest is complete: the final standings are in.
      </p>
      <ul aria-label="Final standings" className="-mx-4 md:mx-0">
        {ordered.map((vip) => (
          <li
            key={vip.key}
            className="flex min-h-14 items-center gap-[9px] border-t px-4 py-2"
          >
            <VipAvatar
              name={vip.lineupName}
              index={vip.index}
              className="size-6.5 rounded-full text-[10px]"
            />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{vip.name}</span>
              <span
                className={cn(
                  "block text-[13px]",
                  vip.cashing ? "text-cashing" : "text-non-cashing",
                )}
              >
                {vip.cashing ? "Cashing" : "Not cashing"}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[17px] font-[650]">
                {formatRank(vip.rank.to)}
              </span>
              <span className="block text-[13px] text-muted-foreground">
                {formatPoints(vip.points.to)} pts
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The Summary: a row and track per VIP, with the selected VIP's detail under it (phone) or beside it. */
export function SummaryView({
  comparison,
  model,
  username,
}: {
  comparison: ShiftsComparison;
  model: LiveModel;
  username: string | undefined;
}) {
  const isPhone = useIsPhone();
  const [picked, setPicked] = useState<string | null>(null);
  const vips: NamedVip[] = summaryVips(comparison).map((vip) =>
    Object.assign(vip, {
      name: vipName(model, vip.key, username),
      lineupName: lineupName(model, vip.key),
      index: model.vips.findIndex((candidate) => candidate.key === vip.key),
    }),
  );
  if (vips.length === 0)
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No VIPs are tracked in this contest.
      </p>
    );
  if (comparison.to.contestState === "completed")
    return <FinalStandings vips={vips} />;
  const since = sinceText(comparison.from.snapshotAt, comparison.to.snapshotAt);
  const heading = (
    <Heading
      comparison={comparison}
      since={since}
      moved={
        vips.some((vip) => vip.shifted) ||
        comparison.items.some((item) => item.kind === "cash-line")
      }
    />
  );
  if (isPhone)
    return (
      <div className="space-y-3">
        {heading}
        <SummaryTracks
          vips={vips}
          selected={picked}
          onSelect={(key) => setPicked(key === picked ? null : key)}
          detail={(vip) => <RowDetail vip={vip} since={since} />}
        />
      </div>
    );
  const selected = vips.find((vip) => vip.key === picked) ?? vips[0];
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
      <div className="space-y-3">
        {heading}
        <SummaryTracks
          vips={vips}
          selected={selected.key}
          onSelect={setPicked}
        />
      </div>
      <SummaryPanel vip={selected} since={since} />
    </div>
  );
}
