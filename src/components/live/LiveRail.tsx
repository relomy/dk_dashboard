import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { formatRank } from "../../lib/format";
import type { LiveModel, LiveTrain, LiveVip } from "../../lib/liveModel";
import {
  moodOf,
  tabWord,
  toneOf,
  trainStanding,
  vipStanding,
  type Standing,
} from "../../lib/panel";
import { VipAvatar } from "./atoms";
import { GameList, type GameStripProps } from "./GameStrip";
import type { LiveView, LiveViewState } from "./liveView";
import { PANEL_MOOD, TONE_TEXT } from "./presentation";
import ViewLink from "./ViewLink";

/**
 * A rail row without a standing: a plain pill, filled when it is the view showing. One that `joins`
 * takes the neutral panel's tint instead and reaches it.
 */
function PlainRow({
  search,
  active,
  label,
  detail,
  joins = false,
}: {
  search: string;
  active: boolean;
  label: string;
  detail: string;
  joins?: boolean;
}) {
  const joined = active && joins;
  return (
    <ViewLink
      search={search}
      active={active}
      variant="rail"
      className={
        joined
          ? PANEL_MOOD.neutral
          : cn("mr-3 rounded-r-xl", active && "bg-accent")
      }
    >
      <span className="min-w-0 leading-[17px]">
        <span className="block font-[550]">{label}</span>
        <span className={cn("block text-xs", dim(joined))}>{detail}</span>
      </span>
    </ViewLink>
  );
}

/** The selected VIP or Train takes the panel's tint, neutral included, and joins it. */
function FocusRow({
  search,
  active,
  standing,
  rank,
  children,
}: {
  search: string;
  active: boolean;
  standing: Standing;
  rank: number | null;
  children: ReactNode;
}) {
  return (
    <ViewLink
      search={search}
      active={active}
      variant="rail"
      className={active ? PANEL_MOOD[moodOf(standing)] : undefined}
    >
      {children}
      <span
        className={cn(
          "shrink-0 text-[13px] font-semibold",
          TONE_TEXT[toneOf(standing)] ||
            (active ? "text-(--panel-dim)" : "text-muted-foreground"),
        )}
      >
        {tabWord(standing, rank)}
      </span>
    </ViewLink>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return (
    <h2 className="px-3 pt-5 pb-1.5 text-[13px] font-medium text-muted-foreground">
      {children}
    </h2>
  );
}

const dim = (active: boolean) =>
  active ? "text-(--panel-dim)" : "text-muted-foreground";

/** The tablet and desktop rail: Players, then the VIPs, the largest Trains and the games. */
function LiveRail({
  model,
  view,
  searchFor,
  focusedVip,
  focusedTrain,
  listedTrains,
  games,
}: {
  model: LiveModel;
  view: LiveView;
  searchFor: LiveViewState["searchFor"];
  focusedVip: LiveVip | null;
  focusedTrain: LiveTrain | null;
  listedTrains: LiveTrain[];
  games: GameStripProps;
}) {
  const noTrains =
    model.trains.availability === "available" ? "none" : "unavailable";
  return (
    <nav
      aria-label="Live views"
      className="flex min-w-0 flex-col pt-4 pb-6 pl-3 xl:overflow-y-auto"
    >
      <PlainRow
        search={searchFor("players")}
        active={view === "players"}
        label="Players"
        // The table's order until the user sorts it.
        detail={`${model.pool.length} by ${model.contest.state === "upcoming" ? "salary" : "ownership"}`}
        joins
      />
      {model.vips.length === 0 ? (
        <PlainRow
          search={searchFor("vips")}
          active={view === "vips"}
          label="VIPs"
          detail="none tracked"
        />
      ) : (
        <>
          <Heading>VIPs</Heading>
          {model.vips.map((vip, index) => {
            const active = view === "vips" && vip.key === focusedVip?.key;
            return (
              <FocusRow
                key={vip.key}
                search={searchFor("vips", { vip: vip.key })}
                active={active}
                standing={vipStanding(model, vip)}
                rank={vip.rank}
              >
                <VipAvatar
                  name={vip.name}
                  index={index}
                  className="size-[26px] rounded-full text-[10px]"
                />
                <span className="min-w-0 flex-1 leading-[17px]">
                  <span className="block font-[550] break-words">
                    {vip.name}
                  </span>
                  <span className={cn("block text-xs", dim(active))}>
                    {formatRank(vip.rank)}
                  </span>
                </span>
              </FocusRow>
            );
          })}
        </>
      )}
      {focusedTrain ? (
        <>
          <Heading>Trains</Heading>
          {listedTrains.map((train) => {
            const active = view === "trains" && train.id === focusedTrain.id;
            return (
              <FocusRow
                key={train.id}
                search={searchFor("trains", { train: train.id })}
                active={active}
                standing={trainStanding(model, train)}
                rank={train.rank}
              >
                <span className="w-[42px] shrink-0 text-[15px] font-[650] tracking-[-0.02em]">
                  {`×${train.entries}`}
                </span>
                <span className={cn("min-w-0 flex-1 text-xs", dim(active))}>
                  {formatRank(train.rank)}
                </span>
              </FocusRow>
            );
          })}
        </>
      ) : (
        <PlainRow
          search={searchFor("trains")}
          active={view === "trains"}
          label="Trains"
          detail={noTrains}
        />
      )}
      {games.games.length > 0 ? (
        <>
          <Heading>Games</Heading>
          <GameList {...games} />
        </>
      ) : null}
    </nav>
  );
}

export default LiveRail;
