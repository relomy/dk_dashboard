import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useHasReplay } from "../../hooks/useReplay";

/** The way into a finished contest's replay. No replay, nothing at all. */
export function ReplayLink({
  contestId,
  search = "",
  className,
}: {
  contestId: string;
  /** The query of the replay's address, such as where its back link leads. */
  search?: string;
  className?: string;
}) {
  if (!useHasReplay(contestId)) return null;
  return (
    <Link
      to={{ pathname: `/my-contests/${contestId}/replay`, search }}
      className={cn("flex items-center gap-1 font-medium", className)}
    >
      Replay
      <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
    </Link>
  );
}
