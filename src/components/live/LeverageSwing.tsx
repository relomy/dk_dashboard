import { useId } from "react";
import {
  groupSwing,
  wholePct,
  type SwingGroup,
  type SwingSide,
} from "../../lib/leveragePhone";
import type {
  LiveModel,
  LivePoolPlayer,
  LiveSwingPlayer,
  LiveVip,
} from "../../lib/liveModel";
import { playerLine, positionChip, smallText } from "../../lib/playerList";
import { FuzzyMatchMark } from "./atoms";
import { Missing, PositionChip } from "./cardAtoms";
import { OwnPie } from "./OwnPie";
import { StatusDot } from "./PlayersPhoneRow";
import { HeatIcon } from "./rowIcons";

type Swing = LiveSwingPlayer & {
  player: LivePoolPlayer | null;
  gameStatus: LivePoolPlayer["gameStatus"];
};

/** The feed's swing players with their pool rows, matched by key, else by name. */
function swingWithPool(
  players: LiveSwingPlayer[],
  pool: LivePoolPlayer[],
): Swing[] {
  return players.map((swing) => {
    const player =
      pool.find((row) => row.key === swing.playerKey) ??
      pool.find((row) => row.name.trim() === swing.name.trim()) ??
      null;
    return { ...swing, player, gameStatus: player?.gameStatus ?? null };
  });
}

/** A swing player as the Players list draws a row, led by the share of entries below cash. */
function SwingRow({
  swing,
  sport,
  largest,
}: {
  swing: Swing;
  sport: string;
  largest: number;
}) {
  const { player, ownershipRemainingPct: share } = swing;
  const fill = share === null || largest <= 0 ? 0 : share / largest;
  const points = player ? smallText(player, "points") : "";
  return (
    <li className="relative tabular-nums">
      <div className="grid grid-cols-[38px_minmax(0,1fr)_auto] items-baseline gap-x-2.5 px-4 pt-[9px] pb-2.5 md:px-7">
        {player ? (
          <PositionChip chip={positionChip(sport, player.position)} />
        ) : (
          <span />
        )}
        <span className="flex min-w-0 items-center gap-[5px] text-base leading-[22px] font-[550] tracking-[-0.012em] whitespace-nowrap">
          <span className="truncate">{swing.name}</span>
          <FuzzyMatchMark match={player?.liveGolf?.fuzzyMatch} />
          <HeatIcon icon={player?.valueIcon ?? null} />
        </span>
        <span
          className="flex items-center justify-end gap-[7px] leading-[22px] tracking-[-0.035em]"
          style={{
            fontSize: `${16 + fill * 10}px`,
            fontWeight: Math.round(500 + fill * 190),
          }}
        >
          <OwnPie pct={share} className="size-3.5" />
          <span className="sr-only">share below cash </span>
          {share === null ? <Missing /> : <span>{wholePct(share)}</span>}
        </span>
        {player ? (
          <span className="col-span-2 col-start-2 mt-[3px] flex justify-between gap-2 text-[13px] leading-[18px] text-muted-foreground">
            <span className="flex min-w-0 items-center gap-1.5">
              <StatusDot status={player.gameStatus} />
              <span className="truncate">
                {playerLine(player, {
                  golf: false,
                  showdown: /showdown$/i.test(sport),
                })}
              </span>
            </span>
            {points === "" ? null : (
              <span className="shrink-0 font-medium text-foreground">
                <span className="sr-only">pts </span>
                {points ?? <Missing />}
              </span>
            )}
          </span>
        ) : null}
      </div>
      <span
        aria-hidden="true"
        className="absolute right-4 bottom-0 left-16 h-[3px] md:right-7 md:left-[76px]"
      >
        <span className="absolute inset-x-0 bottom-0 h-px bg-border" />
        <span
          data-bar="share"
          className="absolute bottom-0 left-0 h-full rounded-r-[2px] bg-cash-line"
          style={{ width: `${Math.min(100, Math.max(0, share ?? 0))}%` }}
        />
      </span>
    </li>
  );
}

const SIDES: Record<
  Exclude<SwingSide, "all">,
  { title: string; detail: (name: string) => string }
> = {
  fade: { title: "Fade", detail: (name) => `${name} doesn't have them` },
  have: { title: "Have", detail: (name) => `${name} has them too` },
  unknown: {
    title: "Not known yet",
    detail: () => "could be in a locked slot",
  },
};

function Group({
  group,
  name,
  sport,
  largest,
}: {
  group: SwingGroup<Swing>;
  name: string;
  sport: string;
  largest: number;
}) {
  const id = useId();
  const side = group.side === "all" ? null : SIDES[group.side];
  return (
    <>
      {side ? (
        <div className="flex flex-wrap items-baseline gap-x-2 border-b px-4 pt-3 pb-1.5 text-[13px] text-muted-foreground [ul+&]:pt-5 md:px-7">
          <h3 id={id} className="text-sm font-[650] text-foreground">
            {side.title}
          </h3>
          <span>{side.detail(name)}</span>
        </div>
      ) : null}
      <ul
        aria-labelledby={side ? id : undefined}
        aria-label={side ? undefined : "Swing players"}
      >
        {group.players.map((swing) => (
          <SwingRow
            key={swing.key}
            swing={swing}
            sport={sport}
            largest={largest}
          />
        ))}
      </ul>
    </>
  );
}

export function LeverageSwing({
  model,
  players,
  vip,
}: {
  model: LiveModel;
  players: LiveSwingPlayer[];
  vip: LiveVip | null;
}) {
  const id = useId();
  const swing = swingWithPool(players, model.pool);
  const largest = Math.max(
    0,
    ...swing.map((row) => row.ownershipRemainingPct ?? 0),
  );
  return (
    <section aria-labelledby={id}>
      <div className="px-4 pt-[22px] pb-1.5 md:px-7">
        <h2
          id={id}
          className="text-[17px] leading-[22px] font-[650] tracking-[-0.015em]"
        >
          Swing players
        </h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">
          Share of entries below cash with each one
        </p>
      </div>
      {swing.length === 0 ? (
        <p className="px-4 pt-1.5 text-sm text-muted-foreground md:px-7">
          No swing players right now.
        </p>
      ) : (
        groupSwing(vip?.players ?? null, swing).map((group) => (
          <Group
            key={group.side}
            group={group}
            name={vip?.name ?? ""}
            sport={model.sport}
            largest={largest}
          />
        ))
      )}
    </section>
  );
}
