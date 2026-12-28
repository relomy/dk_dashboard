import { useQuery } from "@tanstack/react-query";
import { ApiError, fetchJson } from "../lib/api";
import { parseReplayList, type ListedReplay } from "../lib/replayList";

/** `replays` is null when no list has been published yet, which is not an error. */
async function loadReplayList(): Promise<{ replays: ListedReplay[] | null }> {
  try {
    const payload = await fetchJson<unknown>("/api/replays", { retries: 0 });
    return { replays: parseReplayList(payload) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { replays: null };
    }
    throw error;
  }
}

export function useReplayList() {
  return useQuery({
    queryKey: ["replay-list"],
    queryFn: loadReplayList,
    staleTime: 300_000,
    retry: false,
  });
}
