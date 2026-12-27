import { useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import { formatPmr, formatRank } from "../../lib/format";
import type { LiveModel, LiveTrain, LiveVip } from "../../lib/liveModel";
import { trainClosenessLabel } from "../../lib/livePresentation";
import {
  moodOf,
  squareCorners,
  tabWord,
  toneOf,
  trainPanel,
  trainStanding,
} from "../../lib/panel";
import { trainSelection } from "../../lib/crowd";
import { trainFacts } from "../../lib/panelFacts";
import { Crowd } from "./Crowd";
import { FocusTabs } from "./FocusTabs";
import LineupGroups from "./LineupGroups";
import { FactsStrip, Panel } from "./Panel";
import { VipAvatar } from "./atoms";
import { LINEUP_COLUMN } from "./presentation";
import ViewLink from "./ViewLink";

/** The rail's Train rows: size badge, closeness label, best rank and PMR, each linking to that Train. */
export function TrainRailRows({
  trains,
  activeId,
  hrefFor,
}: {
  trains: LiveTrain[];
  activeId: string | null;
  hrefFor: (train: LiveTrain) => string;
}) {
  return (
    <>
      {trains.map((train) => {
        const closeness = trainClosenessLabel(train.closeness);
        return (
          <ViewLink
            key={train.id}
            search={hrefFor(train)}
            active={train.id === activeId}
            variant="rail"
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-muted text-[11px] font-bold text-foreground">
              {`×${train.entries}`}
            </span>
            <span className="min-w-0 flex-1">
              {closeness ? (
                <span className="block truncate text-sm font-medium">
                  {closeness}
                </span>
              ) : null}
              <span className="block text-[11px] text-muted-foreground">
                {`best ${formatRank(train.rank)} · ${formatPmr(train.pmr)} PMR`}
              </span>
            </span>
          </ViewLink>
        );
      })}
    </>
  );
}

/** The phone's tabs for switching between Trains. */
export function TrainTabs({
  model,
  trains,
  activeId,
  hrefFor,
}: {
  model: LiveModel;
  trains: LiveTrain[];
  activeId: string;
  hrefFor: (train: LiveTrain) => string;
}) {
  return (
    <FocusTabs
      label="Trains"
      activeKey={activeId}
      tabs={trains.map((train) => {
        const standing = trainStanding(model, train);
        return {
          key: train.id,
          search: hrefFor(train),
          title: (
            <span className="text-[17px] leading-5 tracking-[-0.02em]">
              {`×${train.entries}`}
            </span>
          ),
          word: tabWord(standing, train.rank),
          tone: toneOf(standing),
          mood: moodOf(standing),
        };
      })}
    />
  );
}

/** How many riding entries the line names before counting the rest. */
const RIDING_NAMES_SHOWN = 8;

function RidingLine({ train }: { train: LiveTrain }) {
  const shown = train.ridingNames.slice(0, RIDING_NAMES_SHOWN);
  if (shown.length === 0) return null;
  const more = train.entries - shown.length;
  return (
    <p
      className={cn(
        LINEUP_COLUMN,
        "px-4 pt-1 pb-5 text-[13px] break-words text-muted-foreground",
      )}
    >
      {"Riding it: "}
      <b className="font-medium text-foreground">{shown.join(", ")}</b>
      {more > 0 ? ` and ${more} more` : null}
    </p>
  );
}

/** How many players each VIP shares with the Train, most first; a VIP sharing none is left out. */
function ShareGrid({ model, train }: { model: LiveModel; train: LiveTrain }) {
  const riding = new Set(train.entryKeys);
  const rows = train.vipOverlaps
    .map((overlap) => ({
      ...overlap,
      index: model.vips.findIndex((vip) => vip.key === overlap.key),
    }))
    .filter((row) => row.shared > 0 || riding.has(row.key))
    .sort((a, b) => b.shared - a.shared);
  if (rows.length === 0) return null;
  return (
    <ul
      aria-label="VIPs sharing this train"
      className={cn(LINEUP_COLUMN, "grid grid-cols-3 border-b px-4")}
    >
      {rows.map((row) => (
        <li
          key={row.key}
          className="flex h-13 min-w-0 items-center gap-2 text-[13px] text-muted-foreground"
        >
          <VipAvatar
            name={row.name}
            index={row.index}
            className="size-6.5 rounded-full text-[10px]"
          />
          <span className="sr-only">{row.name}</span>
          <span className="min-w-0">
            {riding.has(row.key) ? (
              "riding it"
            ) : (
              <>
                {"shares "}
                <b className="font-semibold whitespace-nowrap text-foreground">{`${row.shared} of ${train.players.length}`}</b>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * The focused Train: the panel, how much each VIP shares with it, the facts, its lineup grouped by game
 * status, and a few of the entries riding it.
 */
export function TrainView({
  model,
  train,
  vipHref,
  tabs,
}: {
  model: LiveModel;
  train: LiveTrain;
  /** The `search` of a link to a VIP, for a tapped pin. */
  vipHref: (vip: LiveVip) => string;
  /** The Trains the phone's tabs above list; absent where there are no tabs. */
  tabs?: LiveTrain[];
}) {
  const view = trainPanel(model, train);
  const navigate = useNavigate();
  const closeness = trainClosenessLabel(train.closeness);
  return (
    <>
      <Panel
        view={view}
        corners={
          tabs ? squareCorners(tabs.indexOf(train), tabs.length) : undefined
        }
        title={
          <h2 className="sr-only">
            {[`×${train.entries}`, closeness].filter(Boolean).join(" · ")}
          </h2>
        }
      >
        <Crowd
          model={model}
          selection={trainSelection(model, train)}
          onPickVip={(index) =>
            void navigate({ search: vipHref(model.vips[index]) })
          }
        />
      </Panel>

      <ShareGrid model={model} train={train} />

      <FactsStrip facts={trainFacts(model, train)} />

      {train.players.length === 0 ? (
        <p className="text-sm text-muted-foreground max-md:px-1">
          No lineup is available for this train.
        </p>
      ) : (
        <LineupGroups
          key={train.id}
          players={train.players}
          sport={model.sport}
          contestState={model.contest.state}
        />
      )}

      <RidingLine train={train} />
    </>
  );
}

export function NoTrains({ unavailable }: { unavailable: boolean }) {
  return (
    <p className="text-sm text-muted-foreground">
      {unavailable
        ? "Train data unavailable for this contest."
        : "No trains available."}
    </p>
  );
}
