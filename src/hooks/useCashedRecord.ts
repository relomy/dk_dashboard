import { cashedCount, findUserEntries } from "../lib/recentResults";
import { useEffectiveUsername, useRecentResults } from "./useRecentResults";

/**
 * In how many of the last 30 days' contests the signed-in user cashed. Null while that loads, when it
 * fails and when no contest of theirs has a known result: the caller shows the same thing for all three.
 */
export function useCashedRecord() {
  const results = useRecentResults().data?.results;
  const username = useEffectiveUsername().data;
  if (!results || !username) return null;
  return cashedCount(findUserEntries(results, username));
}
