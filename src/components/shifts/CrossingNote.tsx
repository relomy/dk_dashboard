import { useSyncExternalStore } from "react";
import { useMarkShown } from "../../hooks/useMarkShown";
import { useShiftsFeed } from "../../hooks/useShiftsFeed";
import type { LiveModel } from "../../lib/liveModel";
import {
  crossingsOf,
  reasonText,
  summaryVips,
  type CrossingPath,
  type ShiftsFeed,
} from "../../lib/shifts";
import { sinceText } from "./summaryText";

const LEAD: Record<CrossingPath, string> = {
  in: "Moved into cashing",
  out: "Fell out of cashing",
  "in then out": "Moved in, then back out",
  "out then in": "Fell out, then back in",
};

/**
 * The sentence in a VIP's panel while their cash crossing is unread. Showing it counts as the shift having been on
 * screen.
 */
export function CrossingNote({
  model,
  vipKey,
}: {
  model: LiveModel;
  vipKey: string;
}) {
  const feed = useShiftsFeed();
  return feed ? <Note feed={feed} model={model} vipKey={vipKey} /> : null;
}

function Note({
  feed,
  model,
  vipKey,
}: {
  feed: ShiftsFeed;
  model: LiveModel;
  vipKey: string;
}) {
  const items = useSyncExternalStore(feed.subscribe, feed.feed);
  const comparison = useSyncExternalStore(feed.subscribe, feed.comparison);
  const item =
    comparison?.sport === model.sport
      ? crossingsOf(items).find((crossing) => crossing.vipKey === vipKey)
      : undefined;
  useMarkShown(feed, item ? [item.id] : []);
  if (!item || !comparison) return null;
  const vip = summaryVips(comparison).find((row) => row.key === vipKey);
  if (!vip) return null;
  const since = sinceText(comparison.from.snapshotAt, comparison.to.snapshotAt);
  const reason = reasonText({ ...vip, path: item.crossing.path });
  return (
    <p className="mt-3 border-t border-foreground/10 pt-2.5 text-[13px] leading-[19px] text-(--panel-dim) md:text-sm">
      <b className="font-semibold text-foreground">
        {`${LEAD[item.crossing.path]} since ${since}.`}
      </b>
      {reason ? ` ${reason}.` : null}
    </p>
  );
}
