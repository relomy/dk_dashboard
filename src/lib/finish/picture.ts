/** The picture for one view: which rows, and where each is drawn. */
import type { FinishedContest } from "../recentResults";
import { stageLayout, type StageLayout } from "./layout";
import { pictureRows, type PictureRow } from "./rows";
import { payoutsVary } from "./standing";
import {
  frameFor,
  showRows,
  type Frame,
  type Measure,
  type Shown,
  type View,
} from "./window";

export interface PictureInput {
  contest: FinishedContest;
  username: string;
  view: View;
  /** The sizes, and the width the picture has. */
  measure: Measure & { width: number };
}

export interface LaidPicture {
  /** Every row of the contest, of which `shown` is a part. */
  rows: PictureRow[];
  frame: Frame;
  shown: Shown;
  layout: StageLayout;
}

export function layPicture({
  contest,
  username,
  view,
  measure,
}: PictureInput): LaidPicture {
  const picked =
    view.kind === "entry"
      ? view.index
      : view.kind === "page"
        ? view.picked
        : null;
  const rows = pictureRows(contest, username, picked);
  const payouts = payoutsVary(contest);
  const lay = (broken: boolean): LaidPicture => {
    const frame = frameFor(measure, broken);
    const shown = showRows(rows, view, frame);
    const layout = stageLayout(shown.rows, {
      width: measure.width,
      stacked: measure.stacked,
      payouts,
      pad: Math.max(0, -shown.start),
    });
    return { rows, frame, shown, layout };
  };
  const linear = lay(false);
  // A broken scale's label takes room of its own, which only a stacked picture counts.
  return measure.stacked && linear.layout.broken ? lay(true) : linear;
}
