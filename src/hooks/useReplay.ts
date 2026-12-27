import { useQuery } from "@tanstack/react-query";
import { ApiError, fetchJson } from "../lib/api";
import { parseReplay, type Replay } from "../lib/replay";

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

export function useReplay(contestId: string) {
  return useQuery({
    queryKey: ["replay", contestId],
    queryFn: () => loadReplay(contestId),
    // A published replay is never rewritten.
    staleTime: 3_600_000,
    retry: false,
  });
}
