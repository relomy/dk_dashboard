import { useQuery } from "@tanstack/react-query";
import { ApiError, fetchJson } from "../lib/api";
import { isOpen, parseReplay, type Replay } from "../lib/replay";
import { replayRefreshMs } from "../lib/replayRunning";

/**
 * The live file appears a few updates into a contest, and can come back after a long gap, so a way
 * into a running contest's replay keeps asking this often for as long as the contest runs.
 */
export const LOOK_AGAIN_MS = 5 * 60_000;

/** `replay` is null when the contest has none, which is not an error. */
async function loadReplay(
  contestId: string,
): Promise<{ replay: Replay | null }> {
  try {
    const payload = await fetchJson<unknown>(
      `/api/replay?contest_id=${encodeURIComponent(contestId)}`,
      { retries: 0 },
    );
    return { replay: parseReplay(payload) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return { replay: null };
    }
    throw error;
  }
}

export function useReplay(
  contestId: string,
  {
    enabled = true,
    keepAskingMs = false,
  }: {
    enabled?: boolean;
    /**
     * How often to ask while there is no file, or once an unfinished one is too old for
     * `replayRefreshMs` to go on. Without it the second case stops.
     */
    keepAskingMs?: number | false;
  } = {},
) {
  return useQuery({
    queryKey: ["replay", contestId],
    queryFn: () => loadReplay(contestId),
    enabled,
    // A finished replay is never rewritten. A live file, or none yet, is looked for again on reopening.
    staleTime: ({ state }) =>
      state.data?.replay && !state.data.replay.live ? 3_600_000 : 0,
    refetchInterval: ({ state }) => {
      const replay = state.data?.replay;
      if (!replay) return keepAskingMs;
      return isOpen(replay)
        ? replayRefreshMs(replay, Date.now()) || keepAskingMs
        : false;
    },
    retry: false,
  });
}

/** The replay worth linking to, or null: it takes a file that reads and has VIPs. */
export function useLinkableReplay(
  contestId: string,
  keepAskingMs: number | false = false,
): Replay | null {
  const replay = useReplay(contestId, { keepAskingMs }).data?.replay;
  return replay && replay.vips.length > 0 ? replay : null;
}
