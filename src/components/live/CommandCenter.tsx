import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useIsPhone } from "../../hooks/useMediaQuery";
import { formatAge, formatPoints } from "../../lib/format";
import type { LiveModel, LiveTrain, LiveVip } from "../../lib/liveModel";
import { ReplayLink } from "../replay/ReplayLink";
import TopBarSlot from "../TopBarSlot";
import { GameTicker } from "./GameStrip";
import LeveragePanel from "./LeveragePanel";
import LeverageRail, { type LeverageFocus } from "./LeverageRail";
import LiveRail from "./LiveRail";
import {
  railTrains,
  resolveFocusedTrain,
  resolveFocusedVip,
  useLiveView,
} from "./liveView";
import { PhoneTabBar } from "./PhoneTabBar";
import PlayersView from "./PlayersView";
import { CrowdZoomProvider } from "./CrowdZoomProvider";
import { NoTrains, TrainTabs, TrainView } from "./TrainView";
import { NoVips, VipTabs, VipView } from "./VipView";

function formatSnapshotTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/**
 * Height of the Final marker, published as a CSS variable on the page root so the marker and the grid's
 * viewport-height calc read the same value. Zero when no marker shows.
 */
const FINAL_MARKER_HEIGHT = "2.25rem";

/**
 * Marks a completed contest as Final with one statement: "Final · 9h ago" from its completion time. When the
 * snapshot has no completion time the age is measured from the start and labelled so ("Final · started 12h ago"),
 * rather than passed off as time since finishing. Age is measured from the snapshot's time (the current time
 * when the snapshot's is unusable). Other states, cancelled included, show nothing.
 */
function FinalMarker({
  contest,
  snapshotAt,
}: {
  contest: LiveModel["contest"];
  snapshotAt: string;
}) {
  if (contest.state !== "completed") return null;
  const finishTime = contest.completedAt ?? contest.startTime;
  const startedOnly = contest.completedAt == null;
  const age = finishTime
    ? (formatAge(finishTime, snapshotAt) ??
      formatAge(finishTime, new Date().toISOString()))
    : null;
  return (
    <div
      role="group"
      aria-label="Contest state"
      className="flex min-h-[var(--final-marker-height)] items-center gap-2 border-b px-4 text-xs"
    >
      <span className="rounded-sm bg-muted px-1.5 py-0.5 font-semibold tracking-widest uppercase">
        Final
      </span>
      {age ? (
        <span className="text-muted-foreground">
          <time dateTime={finishTime ?? undefined}>
            {startedOnly ? `started ${age}` : age}
          </time>
        </span>
      ) : null}
      {/* As tall as the row, taking the border's pixel so the row doesn't grow. */}
      <ReplayLink
        contestId={contest.id}
        search="from=live"
        className="-mr-4 -mb-px ml-auto h-9 pr-4 pl-4 [--focus-offset:-2px]"
      />
    </div>
  );
}

/** The cash line and snapshot time, rendered into the app shell's top bar. Phones' top bar has no room for it. */
function TopBarReadout({ model }: { model: LiveModel }) {
  return (
    <>
      <span className="hidden max-w-xs truncate text-muted-foreground xl:block">
        {model.contest.name}
      </span>
      <span className="whitespace-nowrap text-muted-foreground">
        CASH{" "}
        <span className="text-cash-line">
          {formatPoints(model.cashLine.points)}
        </span>
        <span>
          {model.cashLine.rank === null ? null : (
            <> · TOP {model.cashLine.rank}</>
          )}
          {" · "}
          <time
            dateTime={model.snapshotAt}
            title={`Snapshot at ${new Date(model.snapshotAt).toLocaleString()}`}
          >
            {formatSnapshotTime(model.snapshotAt)}
          </time>
        </span>
      </span>
    </>
  );
}

/**
 * The Live Command center: a rail (tablet and up) or bottom tab bar (phones) picks what fills
 * the main area, and the view (and focused VIP or Train, and chosen game) lives in the URL. Players is
 * the default. The slate's games are a ticker above (phones) or a list in the rail.
 * The Leverage panel sits beside (desktop) or below (tablet) the main area, and is its own tab on phones.
 */
function CommandCenter({
  model,
  title,
}: {
  model: LiveModel;
  title: ReactNode;
}) {
  const isPhone = useIsPhone();
  const { view, vipKey, trainId, gameId, chooseGame, searchFor } =
    useLiveView();
  // One game needs no strip: a Showdown's panel already names it.
  const games = model.games.length > 1 ? model.games : [];
  const chosenGame = games.find((game) => game.id === gameId) ?? null;
  const strip = {
    games,
    snapshotAt: model.snapshotAt,
    chosen: chosenGame?.id ?? null,
    onChoose: chooseGame,
  };
  const trainRows =
    model.trains.availability === "available" ? model.trains.data.rows : null;
  const focusedVip = resolveFocusedVip(model.vips, vipKey);
  const focusedTrain = trainRows
    ? resolveFocusedTrain(trainRows, trainId)
    : null;
  const listedTrains = trainRows ? railTrains(trainRows, focusedTrain) : [];
  const vipHref = (vip: LiveVip) => searchFor("vips", { vip: vip.key });
  const trainHref = (train: LiveTrain) =>
    searchFor("trains", { train: train.id });
  // The rail's Have and Fade follow the focused Train on the Trains view and the focused VIP (the URL's, else the first) everywhere else.
  const leverageFocus: LeverageFocus | null =
    view === "trains" && focusedTrain
      ? {
          label: `×${focusedTrain.entries} train`,
          lineup: focusedTrain.players,
        }
      : focusedVip
        ? {
            label: focusedVip.name,
            lineup: focusedVip.players,
          }
        : null;

  const main =
    view === "vips" ? (
      focusedVip ? (
        <>
          {isPhone ? (
            <VipTabs
              model={model}
              activeKey={focusedVip.key}
              hrefFor={vipHref}
            />
          ) : null}
          <VipView
            model={model}
            vip={focusedVip}
            trainHref={(id) => searchFor("trains", { train: id })}
            vipHref={vipHref}
            tabbed={isPhone}
          />
        </>
      ) : (
        <NoVips />
      )
    ) : view === "trains" ? (
      focusedTrain ? (
        <>
          {isPhone ? (
            <TrainTabs
              model={model}
              trains={listedTrains}
              activeId={focusedTrain.id}
              hrefFor={trainHref}
            />
          ) : null}
          <TrainView
            model={model}
            train={focusedTrain}
            vipHref={vipHref}
            tabs={isPhone ? listedTrains : undefined}
          />
        </>
      ) : (
        <NoTrains unavailable={trainRows === null} />
      )
    ) : view === "leverage" ? (
      <LeveragePanel
        model={model}
        vip={focusedVip}
        vipHref={(vip) => searchFor("leverage", { vip: vip.key })}
      />
    ) : (
      <PlayersView
        model={model}
        isPhone={isPhone}
        game={chosenGame}
        onChooseGame={chooseGame}
        vipHref={(key) => searchFor("vips", { vip: key })}
      />
    );

  return (
    <div
      className={cn(
        // The phone's top bar is taller than the desktop's, so a short page is measured against it.
        isPhone
          ? "min-h-[calc(100vh-var(--app-header-height,57px))]"
          : "min-h-[calc(100vh-37px)]",
        // Room for the floating tab bar.
        isPhone && "pb-[calc(5.5rem+env(safe-area-inset-bottom))]",
      )}
      style={
        {
          "--final-marker-height":
            model.contest.state === "completed" ? FINAL_MARKER_HEIGHT : "0px",
        } as CSSProperties
      }
    >
      <h1 className="sr-only">{title}</h1>
      <TopBarSlot>
        <TopBarReadout model={model} />
      </TopBarSlot>
      {isPhone && games.length > 0 ? <GameTicker {...strip} /> : null}
      <FinalMarker contest={model.contest} snapshotAt={model.snapshotAt} />

      <div
        className={cn(
          "grid md:grid-cols-[256px_minmax(0,1fr)] xl:grid-cols-[256px_minmax(0,1fr)_320px]",
          // The Final marker sits above the grid, so the grid gives up its height (0px when there is no marker).
          "xl:h-[calc(100vh-37px-var(--final-marker-height))]",
        )}
      >
        {isPhone ? null : (
          <LiveRail
            model={model}
            view={view}
            searchFor={searchFor}
            focusedVip={focusedVip}
            focusedTrain={focusedTrain}
            listedTrains={listedTrains}
            games={strip}
          />
        )}

        <div
          className={cn(
            "min-w-0 p-3 xl:overflow-y-auto",
            // A view with a panel fills the column: it hangs from the top bar and meets the rail.
            "md:p-0 md:pb-7",
          )}
        >
          <CrowdZoomProvider contestKey={`${model.sport}:${model.contest.id}`}>
            {main}
          </CrowdZoomProvider>
        </div>

        {isPhone || view === "leverage" ? null : (
          <aside
            aria-label="Leverage"
            className="min-w-0 border-t px-6 py-[22px] md:col-span-2 xl:col-span-1 xl:px-5 xl:ml-3 xl:overflow-y-auto xl:border-t-0 xl:border-l"
          >
            <LeverageRail model={model} focus={leverageFocus} />
          </aside>
        )}
      </div>

      {isPhone ? (
        <PhoneTabBar view={view} searchFor={(tab) => searchFor(tab)} />
      ) : null}
    </div>
  );
}

export default CommandCenter;
