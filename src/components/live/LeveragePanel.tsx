import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useSnapshotClock } from "../../hooks/useSnapshotClock";
import { leverageRows, type LeverageRow } from "../../lib/leverage";
import {
  isAllFinal,
  leverageFacts,
  leverageWord,
  opensText,
  verdictOf,
  verdictSentence,
  wholePct,
} from "../../lib/leveragePhone";
import type { LiveLineupPlayer, LiveModel, LiveVip } from "../../lib/liveModel";
import { notStarted, squareCorners } from "../../lib/panel";
import { baseSport } from "../../lib/playerCard";
import { VipAvatar } from "./atoms";
import { FocusTabs } from "./FocusTabs";
import { LeverageLeaders } from "./LeverageLeaders";
import { LeverageLevel } from "./LeverageLevel";
import { LeverageSwing } from "./LeverageSwing";
import { FactsStrip } from "./Panel";
import { LINEUP_COLUMN, PANEL_MOOD } from "./presentation";

/** The lineup the desktop rail's HAVE/FADE is measured against: the focused VIP, or the focused Train. */
export interface LeverageFocus {
  label: string;
  /** The VIP's key when a VIP is in focus, so Leverage vs field can highlight them. */
  vipKey: string | null;
  lineup: LiveLineupPlayer[];
}

type Corners = ReturnType<typeof squareCorners> | null;

/** The neutral panel: under the tabs where there are some, else hanging from the top bar. */
function Slab({
  corners,
  children,
}: {
  corners: Corners;
  children: ReactNode;
}) {
  return (
    <section
      aria-label="Position"
      className={cn(
        LINEUP_COLUMN,
        PANEL_MOOD.neutral,
        "px-4 pt-4.5 pb-3.5 md:px-7 md:pt-[22px] md:pb-[18px]",
        corners
          ? cn(
              "rounded-t-xl",
              corners.left && "rounded-tl-none",
              corners.right && "rounded-tr-none",
            )
          : "-mt-3 rounded-b-xl md:mt-0 md:rounded-t-none",
      )}
    >
      {children}
    </section>
  );
}

const STATUS = "text-sm leading-[18px] font-semibold md:text-[15px]";
const HEADLINE =
  "text-[46px] leading-[50px] font-[650] tracking-[-0.045em] whitespace-nowrap max-[379px]:text-[42px] md:text-[64px] md:leading-[70px]";
const WHY =
  "mt-2.5 max-w-[56ch] text-sm leading-5 text-(--panel-dim) md:text-[15px]";

function Standing({
  rows,
  selected,
  max,
  corners,
}: {
  rows: LeverageRow[];
  selected: number;
  max: number;
  corners: Corners;
}) {
  const { vip, own, field, partial } = rows[selected];
  if (own === null || field === null) {
    return (
      <Slab corners={corners}>
        <p className="text-sm leading-5 font-semibold">
          {own === null
            ? `${vip.name}'s ownership left isn't in this contest's feed.`
            : "The field average isn't in this contest's feed."}
        </p>
      </Slab>
    );
  }
  const { kind, difference } = verdictOf(own, field);
  const side = kind === "chalkier" ? "over" : "under";
  const locked = vip.players?.filter((player) => player.locked).length ?? 0;
  return (
    <Slab corners={corners}>
      <p className={STATUS}>
        {kind === "level"
          ? "Level with the field"
          : `${kind === "chalkier" ? "Chalkier" : "Rarer"} than the field`}
      </p>
      <p className="mt-1 flex items-baseline justify-between gap-3 tabular-nums">
        <span className={HEADLINE}>{wholePct(own)}</span>
        {kind === "level" ? null : (
          <span className="text-[26px] leading-[50px] font-[550] tracking-[-0.03em] md:text-[36px] md:leading-[70px]">
            {difference}
          </span>
        )}
      </p>
      <p className="flex justify-between gap-3 text-[13px] leading-[18px] text-(--panel-dim) md:text-sm">
        <span>ownership left</span>
        {kind === "level" ? null : <span>points {side} the field</span>}
      </p>
      <LeverageLevel rows={rows} selected={selected} field={field} max={max} />
      <p className={WHY}>{verdictSentence(kind, vip.name, locked, partial)}</p>
    </Slab>
  );
}

/** Before the start: when the view opens, and nothing under it. */
function Upcoming({ model }: { model: LiveModel }) {
  const now = useSnapshotClock();
  const { status, headline } = notStarted(model, now);
  return (
    <Slab corners={null}>
      {status ? <p className={STATUS}>{status}</p> : null}
      <p className={cn("mt-1", HEADLINE)}>{headline}</p>
      <p className={WHY}>{opensText(baseSport(model.sport))}</p>
    </Slab>
  );
}

function Final() {
  return (
    <Slab corners={null}>
      <p className={STATUS}>Final</p>
      <p className={cn("mt-1 tabular-nums", HEADLINE)}>
        0% <span className="text-[22px] tracking-normal">left</span>
      </p>
      <p className={WHY}>
        No ownership left. Every game is final, so nothing can swing.
      </p>
    </Slab>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="px-4 pt-2 text-sm leading-5 md:px-7">{children}</p>;
}

/** What is left to say when the feed cannot compare anyone: a note, then the leaders. */
function LeadersOnly({
  model,
  children,
}: {
  model: LiveModel;
  children: ReactNode;
}) {
  return (
    <div className={LINEUP_COLUMN}>
      <Note>{children}</Note>
      <LeverageLeaders model={model} />
    </div>
  );
}

function Compared({
  model,
  vip,
  vipHref,
}: {
  model: LiveModel;
  vip: LiveVip | null;
  vipHref: (vip: LiveVip) => string;
}) {
  const { rows, max } = leverageRows(model);
  const selected = vip ? model.vips.indexOf(vip) : -1;
  const { threat } = model;
  return (
    <>
      {vip ? (
        // From 768px the column has no padding for the tabs' margins to bleed into.
        <div className="md:px-3 md:pt-3">
          <FocusTabs
            label="VIPs"
            roomy
            activeKey={vip.key}
            tabs={rows.map((row, index) => ({
              key: row.vip.key,
              search: vipHref(row.vip),
              lead: (
                <VipAvatar
                  name={row.vip.name}
                  index={index}
                  className="size-6.5 rounded-full text-[10px] max-[379px]:size-6"
                />
              ),
              title: (
                <span className="text-[13px] max-[379px]:text-[12.5px]">
                  {row.vip.name}
                </span>
              ),
              word: leverageWord(row),
              tone: "neutral",
              mood: "neutral",
            }))}
          />
        </div>
      ) : null}
      {vip ? (
        <Standing
          rows={rows}
          selected={selected}
          max={max}
          corners={squareCorners(selected, rows.length)}
        />
      ) : (
        <div className={LINEUP_COLUMN}>
          <Note>No VIPs to compare with the field.</Note>
        </div>
      )}
      <FactsStrip facts={leverageFacts(model, vip)} />
      <div className={cn(LINEUP_COLUMN, "border-t")}>
        {threat.availability === "available" ? (
          <LeverageSwing
            model={model}
            players={threat.data.swingPlayers}
            vip={vip}
          />
        ) : (
          <p className="px-4 pt-[22px] text-sm md:px-7">
            Swing players aren't in this contest's feed.
          </p>
        )}
        <LeverageLeaders model={model} />
      </div>
    </>
  );
}

/**
 * The Leverage view: the VIP in focus against the field, the swing players they have or don't, and the
 * entries with the most still to come. Where there is nothing to compare, it says why.
 */
function LeveragePanel({
  model,
  vip,
  vipHref,
}: {
  model: LiveModel;
  vip: LiveVip | null;
  /** The `search` of a link to a VIP's leverage. */
  vipHref: (vip: LiveVip) => string;
}) {
  const sport = baseSport(model.sport);
  if (sport === "golf" || sport === "pga") {
    // Golf never gets swing players or a field average; before the start nobody can have finished.
    return model.contest.state === "upcoming" ? (
      <div className={LINEUP_COLUMN}>
        <Note>
          <b className="font-semibold">
            Golf has no swing players or field average.
          </b>
        </Note>
      </div>
    ) : (
      <LeadersOnly model={model}>
        <b className="font-semibold">
          Golf has no swing players or field average.
        </b>{" "}
        <span className="text-muted-foreground">
          Its feed doesn't say who has finished.
        </span>
      </LeadersOnly>
    );
  }
  if (model.contest.state === "upcoming") return <Upcoming model={model} />;
  if (isAllFinal(model)) return <Final />;
  const noField = leverageRows(model).rows.every((row) => row.field === null);
  if (
    model.threat.availability === "unavailable" &&
    noField &&
    model.fieldOwnershipRemaining === null
  ) {
    return (
      <LeadersOnly model={model}>
        <b className="font-semibold">
          Swing players and the field average aren't in this contest's feed.
        </b>
      </LeadersOnly>
    );
  }
  return <Compared model={model} vip={vip} vipHref={vipHref} />;
}

export default LeveragePanel;
