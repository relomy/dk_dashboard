import { cn } from "@/lib/utils";
import { useHealth } from "../../hooks/useHealth";
import { formatAgo } from "../../lib/format";
import { worstStatus } from "../../lib/snapshotStatus";
import { statusLabel, statusTone } from "../../lib/sportStatus";

// Important, so a focused menu row does not turn the Status color into ink.
const TEXT = {
  stale: "text-status-stale!",
  error: "text-status-error!",
} as const;

/**
 * How old the data is, under "Health": a dot and the age, with the Status in words and color when it is
 * stale or failed. `updated` adds the word the desktop row has room for. It holds its line while loading.
 */
export function DataAge({ updated = false }: { updated?: boolean }) {
  const { outcome, snapshotAgeSeconds, sports } = useHealth();

  if (outcome.kind === "loading") return "\u00a0";
  const status =
    outcome.kind === "ready"
      ? worstStatus(sports.map((sport) => sport.status))
      : "error";
  const age =
    snapshotAgeSeconds === null ? "age unknown" : formatAgo(snapshotAgeSeconds);
  const words = updated && snapshotAgeSeconds !== null ? `updated ${age}` : age;
  const line =
    status === "ok"
      ? `${words.charAt(0).toUpperCase()}${words.slice(1)}`
      : `${statusLabel[status]} · ${words}`;

  return (
    <span className={cn(status !== "ok" && TEXT[status])}>
      <span
        aria-hidden="true"
        className={cn(
          "mr-[5px] inline-block size-1.5 rounded-full align-[2px]",
          statusTone[status].dot,
        )}
      />
      {status === "ok" ? (
        <span className="sr-only">{statusLabel.ok}, </span>
      ) : null}
      {outcome.kind === "ready" ? line : "No data"}
    </span>
  );
}
