import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { VipAvatar } from "../live/atoms";
import { vipInitials } from "../live/presentation";

/** Whose avatar a row shows: the user's own, a replay VIP's by its place in the replay, or none. */
export type Mark = { mine: true } | { vip: number } | null;

export function EntryMark({
  mark,
  name,
  className,
}: {
  mark: Mark;
  name: string;
  className?: string;
}) {
  if (!mark) return null;
  const size = cn("rounded-full text-[8px] leading-none", className);
  if ("vip" in mark) {
    return <VipAvatar name={name} index={mark.vip} className={size} />;
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center bg-foreground font-bold text-background",
        size,
      )}
    >
      {vipInitials(name)}
    </span>
  );
}

export function YouBadge({ className }: { className?: string }) {
  return (
    <Badge
      className={cn(
        "h-auto rounded bg-foreground/20 px-1.5 text-foreground",
        className,
      )}
    >
      you
    </Badge>
  );
}
