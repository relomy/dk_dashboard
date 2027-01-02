import { cashedCount, findUserEntries } from "../lib/recentResults";
import { useEffectiveUsername, useRecentResults } from "./useRecentResults";

/**
 * In how many of the last 30 days' contests the signed-in user cashed. Null while that loads, when it
 * fails and when no contest of theirs has a known result: the caller shows the same thing for all three.
 * `tinted` is set once they have cashed at least once; a "0 of 6" record shows, but without the tint.
 */
export function useCashedRecord() {
  const results = useRecentResults().data?.results;
  const username = useEffectiveUsername().data;
  if (!results || !username) return null;
  const count = cashedCount(findUserEntries(results, username));
  return count && { ...count, tinted: count.cashed > 0 };
}
