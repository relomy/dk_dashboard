// The Live model's golf-only figures, re-exported through liveModelTypes.

/** One golfer's Live golf; a field DataGolf did not send is null. */
export interface GolferLiveGolf {
  /** Leaderboard position, as sent: "3", "T63", "WD". */
  position: string | null;
  scoreToPar: number | null;
  /** Today's score to par; null when DataGolf sent none (NaN, or a withdrawn golfer). */
  today: number | null;
  /** Holes completed, as sent: "F", "9". */
  thru: string | null;
  /** Sent only for a golfer who has not started, never with `thru`. */
  teeTime: string | null;
  /** Chances in percentage points: 62.5 means 62.5%. Make-cut is sent only while a cut is in play. */
  makeCutPct: number | null;
  winPct: number | null;
  top5Pct: number | null;
  top10Pct: number | null;
  top20Pct: number | null;
  /** Set when the Golfer match is fuzzy, so a guess; null for an exact match or a correction. */
  fuzzyMatch: { dgName: string | null } | null;
}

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
