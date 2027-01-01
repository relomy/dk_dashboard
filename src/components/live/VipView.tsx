import { Link, useNavigate } from "react-router-dom";
import { cn } from "@/lib/utils";
import type {
  LiveModel,
  LiveVip,
  LiveVipTrainOverlap,
} from "../../lib/liveModel";
import {
  moodOf,
  squareCorners,
  tabWord,
  toneOf,
  vipPanel,
  vipStanding,
} from "../../lib/panel";
import { vipSelection } from "../../lib/crowd";
import { vipFacts } from "../../lib/panelFacts";
import { useSnapshotClock } from "../../hooks/useSnapshotClock";
import { CrossingNote } from "../shifts/CrossingNote";
import { ContestSoFar } from "./ContestSoFar";
import { Crowd } from "./Crowd";
import { FocusTabs } from "./FocusTabs";
import LineupGroups from "./LineupGroups";
import { FactsStrip, Panel } from "./Panel";
import { VipAvatar } from "./atoms";
import { LINEUP_COLUMN } from "./presentation";

/** The phone's tabs for switching between VIPs. */
export function VipTabs({
  model,
  activeKey,
  hrefFor,
}: {
  model: LiveModel;
  activeKey: string;
  hrefFor: (vip: LiveVip) => string;
}) {
  return (
    <FocusTabs
      label="VIPs"
      activeKey={activeKey}
      tabs={model.vips.map((vip, index) => {
        const standing = vipStanding(model, vip);
        return {
          key: vip.key,
          search: hrefFor(vip),
          lead: (
            <VipAvatar
              name={vip.name}
              index={index}
              className="size-6.5 rounded-full text-[10px] max-[379px]:size-6"
            />
          ),
          title: (
            <span className="text-[13px] max-[379px]:text-[12.5px]">
              {vip.name}
            </span>
          ),
          word: tabWord(standing, vip.rank),
          tone: toneOf(standing),
          mood: moodOf(standing),
        };
      })}
    />
  );
}

/** The focused VIP: the panel with the crowd, the facts, and the lineup grouped by game status. */
export function VipView({
  model,
  vip,
  trainHref,
  vipHref,
  tabbed,
}: {
  model: LiveModel;
  vip: LiveVip;
  /** The `search` of a link to a Train. */
  trainHref: (trainId: string) => string;
  /** The `search` of a link to a VIP, for a tapped pin. */
  vipHref: (vip: LiveVip) => string;
  /** Whether the phone's tabs sit directly above. */
  tabbed: boolean;
}) {
  const now = useSnapshotClock();
  const navigate = useNavigate();
  return (
    <>
      <Panel
        view={vipPanel(model, vip, { now })}
        corners={
          tabbed
            ? squareCorners(model.vips.indexOf(vip), model.vips.length)
            : undefined
        }
        title={
          <h2 className="min-w-0 break-words max-md:order-last max-md:flex-1 max-md:text-right max-md:text-sm max-md:leading-[18px] max-md:font-medium md:mb-1.5 md:text-base md:font-semibold">
            {vip.name}
          </h2>
        }
      >
        <CrossingNote model={model} vipKey={vip.key} />
        <Crowd
          model={model}
          selection={vipSelection(model, vip)}
          onPickVip={(index) =>
            void navigate({ search: vipHref(model.vips[index]) })
          }
        />
      </Panel>

      <ContestSoFar model={model} vip={vip} now={now} />

      {vip.trainOverlap ? (
        <TrainRow
          overlap={vip.trainOverlap}
          href={trainHref(vip.trainOverlap.trainId)}
        />
      ) : null}

      <FactsStrip facts={vipFacts(model, vip)} />

      {vip.players.length === 0 ? (
        <p className="text-sm text-muted-foreground max-md:px-1 md:px-7">
          {`No lineup for ${vip.name}`}
          {vip.points === null ? null : (
            <span className="block">
              The feed has this entry's score but not its players.
            </span>
          )}
        </p>
      ) : (
        <LineupGroups
          key={vip.key}
          players={vip.players}
          sport={model.sport}
          golf={model.liveGolf !== null}
          contestState={model.contest.state}
        />
      )}
    </>
  );
}

/** Points at the Train whose lineup this VIP's lineup shares the most players with. */
function TrainRow({
  overlap,
  href,
}: {
  overlap: LiveVipTrainOverlap;
  href: string;
}) {
  return (
    <Link
      to={{ search: href }}
      className={cn(
        LINEUP_COLUMN,
        "flex min-h-12 items-center gap-2.5 border-b px-4 md:min-h-[52px] md:px-7 text-sm text-muted-foreground [--focus-offset:-2px] hover:bg-card",
      )}
    >
      <span aria-hidden="true" className="flex shrink-0 gap-0.5">
        {Array.from({ length: overlap.slotCount }, (_, slot) => (
          <i
            key={slot}
            className={cn(
              "h-3.5 w-1 rounded-[1px]",
              slot < overlap.shared ? "bg-foreground" : "bg-foreground/15",
            )}
          />
        ))}
      </span>
      <span className="min-w-0 flex-1">
        {"Shares "}
        <b className="font-semibold text-foreground">{`${overlap.shared} of ${overlap.slotCount}`}</b>
        {" with a "}
        <b className="font-semibold text-foreground">{`×${overlap.entries}`}</b>
        {" train"}
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 8 14"
        className="h-3.5 w-2 shrink-0 fill-none stroke-current"
        strokeWidth="1.8"
      >
        <path d="m1 1 6 6-6 6" />
      </svg>
    </Link>
  );
}

export function NoVips() {
  return (
    <p className="text-sm text-muted-foreground md:px-7 md:pt-6">
      No VIPs are tracked in this contest.
    </p>
  );
}
