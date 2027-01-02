import { Button } from "@/components/ui/button";
import type { RankedEntry } from "../../lib/finish";
import { formatPoints } from "../../lib/format";
import Payout from "../Payout";

/** The bar that offers the way back to the user's entry. */
export function MyEntryBar({
  entry,
  onJump,
}: {
  entry: RankedEntry;
  onJump: () => void;
}) {
  return (
    <div className="fixed inset-x-3 bottom-3 z-20 mx-auto flex h-13 max-w-md items-center justify-between gap-3 rounded-full bg-popover pr-1.5 pl-5 text-sm shadow-lg ring-1 ring-foreground/10">
      <span>
        <b>{entry.rankLabel}</b> · {formatPoints(entry.entry.points)} ·{" "}
        <Payout cents={entry.entry.payoutCents} />
      </span>
      <Button type="button" className="h-10 rounded-full px-4" onClick={onJump}>
        Jump to my entry
      </Button>
    </div>
  );
}
