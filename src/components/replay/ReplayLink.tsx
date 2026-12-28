import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useLinkableReplay } from "../../hooks/useReplay";
import { isOpen } from "../../lib/replay";

/** The way into a contest's replay. No replay, nothing at all. */
export function ReplayLink({
  contestId,
  search = "",
  className,
  openLabel = "Replay",
  keepAskingMs,
  state,
}: {
  contestId: string;
  /** The query of the replay's address, such as where its back link leads. */
  search?: string;
  className?: string;
  /** The words while the file still follows an unfinished contest. */
  openLabel?: string;
  /** How often to look again while there is no file; see `useReplay`. */
  keepAskingMs?: number | false;
  /** Router state for the replay, such as `seenMarkState`. */
  state?: unknown;
}) {
  const replay = useLinkableReplay(contestId, keepAskingMs);
  if (!replay) return null;
  return (
    <Link
      to={{ pathname: `/my-contests/${contestId}/replay`, search }}
      state={state}
      className={cn("flex items-center gap-1 font-medium", className)}
    >
      {isOpen(replay) ? openLabel : "Replay"}
      <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
    </Link>
  );
}
