import type { ReactNode } from "react";
import type { LivePoolPlayer } from "../../lib/liveModel";
import type { PoolSortKey } from "../../lib/livePlayersQuery";
import type { LeadFigure } from "../../lib/playerList";
import type { ContestState } from "../../lib/types";
import type { AvatarVip } from "./atoms";

// What the desktop table's columns share, golf's and every other sport's.

/** What a cell needs besides its player. */
export interface ColumnContext {
  sport: string;
  /** A golfer has no pace, so golf values stay neutral. */
  golf: boolean;
  contestState: ContestState;
  /** The number the table is sorted by. */
  lead: LeadFigure;
  /** The most points in the pool. */
  mostPoints: number;
  vipsOf: (player: LivePoolPlayer) => AvatarVip[];
  avatarHref: (vip: AvatarVip) => string;
}

/** A column of the desktop table. */
export interface PlayerColumn {
  key: string;
  header: string;
  render: (player: LivePoolPlayer, context: ColumnContext) => ReactNode;
  align: "left" | "right";
  /** Classes of the body cell. */
  cellClass?: string;
  /** Set on a header that sorts. */
  sortKey?: PoolSortKey;
  /** When the column shows, on the header and the cells; one of `SHOWS`. */
  shows?: string;
  /** A header only a screen reader needs. */
  quietHeader?: boolean;
}

/*
 * What gives way as the table's column narrows, by the column's own width. Each entry is the width a
 * column (or the line standing in for it) shows from. Tailwind needs every class written out.
 * Golf gives way in this order: Top 5 and Top 20, Today and Thru, Top 10 and Win, Salary, Cut.
 */
export const SHOWS = {
  game: "hidden @min-[800px]:table-cell",
  salary: "hidden @min-[620px]:table-cell",
  golfDeep: "hidden @min-[1040px]:table-cell",
  golfRound: "hidden @min-[840px]:table-cell",
  golfLikely: "hidden @min-[760px]:table-cell",
  golfSalary: "hidden @min-[620px]:table-cell",
  golfCut: "hidden @min-[560px]:table-cell",
  /** Only beside Cpt, which takes its room. */
  value: "hidden @min-[740px]:table-cell",
};

/** The line under a name, shown only while the columns it stands in for are away. */
export const UNDER = {
  game: "@min-[800px]:hidden",
  golfRound: "@min-[840px]:hidden",
};

/* For what differs within a column below the Salary step: hidden there, or shown only there. */
export const NARROW = {
  hidden: "@max-[620px]:hidden",
  only: "@min-[620px]:hidden",
};

/*
 * The name column's classes: below these widths it takes the spare space and cuts off a name too
 * long for it. Golf's is tight as soon as Top 5 and Top 20 go, so it starts before Today does.
 */
export const NAME_CELL = {
  game: "@max-[800px]:w-full @max-[800px]:max-w-0",
  golfRound: "@max-[1040px]:w-full @max-[1040px]:max-w-0",
};
