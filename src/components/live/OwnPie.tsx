import { cn } from "@/lib/utils";

/** Ownership as a small pie beside its figure; dashed and empty when the feed did not send it. */
export function OwnPie({
  pct,
  className,
}: {
  pct: number | null;
  /** Overrides the size where the pie sits beside a large figure. */
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-[11px] shrink-0 -translate-y-[0.6px] rounded-full",
        pct === null && "border border-dashed border-muted-foreground",
        className,
      )}
      style={
        pct === null
          ? undefined
          : {
              background: `conic-gradient(var(--cash-line) ${pct}%, var(--own-2) 0)`,
            }
      }
    />
  );
}
