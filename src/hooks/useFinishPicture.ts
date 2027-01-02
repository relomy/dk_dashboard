import { useState, type RefObject } from "react";
import { layPicture, pageStart, payoutsVary, type View } from "../lib/finish";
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
  const laid = measure
    ? layPicture({
        contest,
        username,
        view,
        measure: { ...measure, stacked, replay },
      })
    : null;

  return {
    measure,
    picked,
    payouts: payoutsVary(contest),
    shown: laid?.shown ?? null,
    layout: laid?.layout ?? null,
    home: () => setView(HOME),
    show: (index: number) => setView({ kind: "entry", index }),
    page: (up: boolean) => {
      if (!laid) return;
      const start = pageStart(laid.rows, laid.shown, laid.frame, up);
      setView({ kind: "page", start, picked });
    },
  };
}
