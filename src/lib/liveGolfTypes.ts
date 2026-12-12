// The Live model's golf-only figures, re-exported through liveModelTypes.

/** One score of the Cut distribution and its chance, in percentage points, of being the cut. */
export interface LiveCutScore {
  scoreToPar: number;
  pct: number;
}

/** The Projected cut and the Cut distribution it comes from. */
export interface LiveProjectedCut {
  /** The most likely score in the Cut distribution; the lower of two equally likely ones. */
  likeliest: LiveCutScore;
  /** Every score of the Cut distribution, lowest first. */
  distribution: LiveCutScore[];
  /** As `LiveGolfSummary.behindMinutes`, from the distribution's own update time. */
  behindMinutes: number | null;
}

/** What the golf Players view says about Live golf as a whole. */
export interface LiveGolfSummary {
  /** Pool rows without Live golf; null when no row has it, so there is nothing to count against. */
  unmatched: number | null;
  /** A listed golfer has a make-cut chance, which DataGolf's data carries only while a cut is in play. */
  cutInPlay: boolean;
  /** Null when the feed sends no Cut distribution: no cut in play, or no live golf at all. */
  projectedCut: LiveProjectedCut | null;
  /** Whole minutes DataGolf's data lags the snapshot, once far enough behind to say so; else null. */
  behindMinutes: number | null;
}
