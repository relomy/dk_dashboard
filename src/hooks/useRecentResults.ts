import { useQuery } from "@tanstack/react-query";
import { ApiError, fetchJson } from "../lib/api";
import { fetchDraftKingsUsername } from "../lib/authApi";
import { draftKingsUsernameKey } from "./useDraftKingsUsername";
import { parseRecentResults, type RecentResults } from "../lib/recentResults";

/** `results` is null when no results file has been published yet, which is not an error. */
async function loadResults(): Promise<{ results: RecentResults | null }> {
  try {
    const payload = await fetchJson<unknown>("/api/results", { retries: 0 });
    return { results: parseRecentResults(payload) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { results: null };
    }
    throw error;
  }
}

export function useRecentResults(enabled = true) {
  return useQuery({
    queryKey: ["recent-results"],
    queryFn: loadResults,
    enabled,
    staleTime: 300_000,
  });
}

/**
 * The name entries are matched on: the saved DraftKings username, else the login name.
 * `retry: false` is for a page that must not wait on a second attempt after a failure.
 */
export function useEffectiveUsername(
  options: { retry?: false; enabled?: boolean } = {},
) {
  return useQuery({
    queryKey: draftKingsUsernameKey,
    queryFn: fetchDraftKingsUsername,
    select: (value) => value.effective,
    ...options,
  });
}
