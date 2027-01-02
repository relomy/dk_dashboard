import liveCardSnapshot from "../../public/mock/snapshots/live-mock-nfl-live-card.json";

/** The Sunday slates beside the main one; every choice by sport must answer as it does for "nfl". */
export const SLATES = [
  ["nflearly", "NFL Early"],
  ["nflafternoon", "NFL Afternoon"],
] as const;

/* oxlint-disable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment -- The fixture is renamed to another sport key. */
/** The live card snapshot with its NFL data under `key`. */
export function renamedSport(key: string): any {
  const snapshot: any = structuredClone(liveCardSnapshot);
  snapshot.sports = { [key]: snapshot.sports.nfl };
  return snapshot;
}
/* oxlint-enable typescript/no-explicit-any, typescript/no-unsafe-member-access, typescript/no-unsafe-assignment */
