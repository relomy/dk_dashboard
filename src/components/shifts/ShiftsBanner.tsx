import { useState, useSyncExternalStore } from "react";
import { ChevronRight, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useProfiles } from "../../context/ProfileContext";
import { useLatestSnapshot } from "../../hooks/useSnapshot";
import { useLiveModel } from "../../hooks/useLiveModel";
import { useMarkShown } from "../../hooks/useMarkShown";
import { useShiftsFeed } from "../../hooks/useShiftsFeed";
import type { LiveModel } from "../../lib/liveModel";
import {
  crossingsOf,
  type AwaySummary,
  type CrossingItem,
  type ShiftsFeed,
} from "../../lib/shifts";
import { BannerCrossings } from "./BannerCrossings";
import { crossingsInWords } from "./bannerText";
import { awayText, contestStateText } from "./shiftText";

/**
 * The one-row banner under the top bar, about the cash line: who crossed it, that the contest completed, or that
 * nobody crossed during a long absence. Renders nothing without a feed (outside the shell) or without a model for
 * `sport`.
 */
function ShiftsBanner({ sport }: { sport: string | null }) {
  const feed = useShiftsFeed();
  return feed ? <ScopedBanner feed={feed} sport={sport} /> : null;
}

function ScopedBanner({
  feed,
  sport,
}: {
  feed: ShiftsFeed;
  sport: string | null;
}) {
  const { activeProfile } = useProfiles();
  const outcome = useLatestSnapshot();
  const snapshot = outcome.kind === "ready" ? outcome.snapshot : undefined;
  const result = useLiveModel(snapshot, sport?.toLowerCase());
  if (!sport || result?.kind !== "ready") return null;
  // Switching sport or Profile starts the banner over for that scope.
  return (
    <BannerRow
      key={`${result.model.sport}:${activeProfile.id}`}
      feed={feed}
      model={result.model}
      sport={sport}
      username={activeProfile.rules.username}
    />
  );
}

/**
 * Completion wins over crossings, and crossings over the absence line. Only the X calls `markSurfaced`, and it
 * dismisses everything the banner stands for, so nothing dismissed comes back.
 */
function BannerRow({
  feed,
  model,
  sport,
  username,
}: {
  feed: ShiftsFeed;
  model: LiveModel;
  sport: string;
  username: string | undefined;
}) {
  const items = useSyncExternalStore(feed.subscribe, feed.feed);
  const away = useSyncExternalStore(feed.subscribe, feed.awaySummary);
  const [dismissedAway, setDismissedAway] = useState<AwaySummary | null>(null);

  const completion = items.find(
    (item) =>
      item.kind === "contest-state" &&
      item.state.to === "completed" &&
      !item.surfaced,
  );
  const crossings = crossingsOf(items);
  const unsurfaced: CrossingItem[] = crossings.filter((item) => !item.surfaced);
  const shown = completion ? [completion] : unsurfaced;
  useMarkShown(
    feed,
    shown.map((item) => item.id),
  );
  // A crossing still unread makes "nobody crossed" false, even once its row is dismissed.
  const quiet =
    away && away !== dismissedAway && crossings.length === 0 ? away : null;
  if (shown.length === 0 && !quiet) return null;

  const dismiss = () => {
    feed.markSurfaced(
      [...(completion ? [completion] : []), ...unsurfaced].map(
        (item) => item.id,
      ),
    );
    setDismissedAway(away);
  };

  return (
    <section aria-label="Shifts banner" className="border-b bg-card text-sm">
      <div className="flex h-12 items-center">
        <Link
          to={`/shifts/${sport}`}
          aria-label={
            !completion && unsurfaced.length > 0
              ? `${crossingsInWords(model, unsurfaced, username)}. Open Shifts`
              : undefined
          }
          className="flex h-full min-w-0 flex-1 items-center gap-2 pl-3 [--focus-offset:-2px] md:gap-3 md:pl-7"
        >
          {completion ? (
            <span className="min-w-0 flex-1 truncate font-semibold">
              {contestStateText("completed")}
            </span>
          ) : unsurfaced.length > 0 ? (
            <BannerCrossings
              model={model}
              crossings={unsurfaced}
              username={username}
            />
          ) : (
            <span className="min-w-0 flex-1 truncate">
              {`Nobody crossed the cash line in ${awayText(quiet!.minutesAway)}`}
            </span>
          )}
          <span className="hidden shrink-0 text-muted-foreground md:inline">
            See what moved
          </span>
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted-foreground"
          />
        </Link>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={dismiss}
          className="grid size-11 shrink-0 place-items-center text-muted-foreground [--focus-offset:-2px] hover:text-foreground md:mr-4"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </section>
  );
}

export default ShiftsBanner;
