import { useState, type RefObject } from "react";
import {
  frameFor,
  payoutsVary,
  pictureRows,
  showRows,
  stageLayout,
  type View,
} from "../lib/finish";
import type { FinishedContest } from "../lib/recentResults";
import { useStageMeasure } from "./useStageMeasure";

const HOME: View = { kind: "home" };

/** The picture's state: which place in the standings it shows, laid out for the room there is. */
export function useFinishPicture({
  contest,
  username,
  stacked,
  replay,
  stage,
  headline,
}: {
  contest: FinishedContest;
  username: string;
  stacked: boolean;
  replay: boolean;
  stage: RefObject<HTMLElement | null>;
  headline: RefObject<HTMLElement | null>;
}) {
  const [view, setView] = useState<View>(HOME);
  const measure = useStageMeasure(stage, headline, !stacked);
  const picked =
    view.kind === "entry"
      ? view.index
      : view.kind === "page"
        ? view.picked
        : null;
  const payouts = payoutsVary(contest);

  const lay = (broken: boolean) => {
    if (!measure) return null;
    const frame = frameFor({ ...measure, stacked, replay }, broken);
    const shown = showRows(pictureRows(contest, username, picked), view, frame);
    const size = { width: measure.width, stacked, payouts };
    return { shown, layout: stageLayout(shown.rows, size) };
  };
  let laid = lay(false);
  // A broken scale's label takes room of its own, which only a stacked picture counts.
  if (stacked && laid?.layout.broken) laid = lay(true);

  return {
    measure,
    picked,
    payouts,
    shown: laid?.shown ?? null,
    layout: laid?.layout ?? null,
    home: () => setView(HOME),
    show: (index: number) => setView({ kind: "entry", index }),
    page: (start: number) => setView({ kind: "page", start, picked }),
  };
}
