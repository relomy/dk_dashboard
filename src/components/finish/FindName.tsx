import { Search } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatPoints } from "../../lib/format";
import {
  formatPayout,
  searchEntries,
  type FinishedContest,
} from "../../lib/recentResults";

/** Name search whose matches open above (or below) the field; choosing one moves the picture. */
export function FindName({
  contest,
  query,
  onQuery,
  onPick,
  below,
}: {
  contest: FinishedContest;
  query: string;
  onQuery: (query: string) => void;
  /** An entry's position in `contest.entries`, and its name. */
  onPick: (index: number, name: string) => void;
  /** The matches open under the field. */
  below: boolean;
}) {
  const id = useId();
  // A chosen name stays in the field with the matches put away. Typing a whole name is not choosing it.
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = query === picked;
  const found = chosen ? [] : searchEntries(contest, query);
  const searching = !chosen && query.trim() !== "";
  const pick = (entry: (typeof found)[number]["entry"]) => {
    setPicked(entry.name);
    onPick(contest.entries.indexOf(entry), entry.name);
  };
  return (
    <div
      className="relative min-w-0 flex-1"
      onKeyDown={(event) => {
        if (event.key === "Escape") onQuery("");
      }}
    >
      <Label htmlFor={id} className="sr-only">
        Find a name
      </Label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        id={id}
        type="search"
        placeholder="Find a name"
        value={query}
        className={cn("pl-9", below ? "h-11" : "h-9")}
        onChange={(event) => {
          setPicked(null);
          onQuery(event.target.value);
        }}
        onKeyDown={(event) => {
          const first = found[0];
          if (event.key === "Enter" && first) pick(first.entry);
        }}
      />
      {searching ? (
        <div
          className={cn(
            "absolute inset-x-0 z-10 max-h-64 overflow-y-auto rounded-lg bg-popover p-1 shadow-lg ring-1 ring-foreground/10",
            below ? "top-full mt-1" : "bottom-full mb-1",
          )}
        >
          {found.length > 0 ? (
            <ul aria-label="Matching entries">
              {found.map(({ entry, rankLabel }, index) => (
                <li key={`${entry.rank}-${entry.name}-${index}`}>
                  <button
                    type="button"
                    onClick={() => pick(entry)}
                    className="grid min-h-9 w-full grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-md px-2.5 text-left [--focus-offset:-2px] hover:bg-foreground/10"
                  >
                    <span className="text-muted-foreground">{rankLabel}</span>
                    <span className="truncate">{entry.name}</span>
                    <span>
                      {formatPoints(entry.points)}{" "}
                      <span
                        className={
                          entry.payoutCents
                            ? "text-cashing"
                            : "text-muted-foreground"
                        }
                      >
                        {formatPayout(entry.payoutCents)}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="p-2.5 text-muted-foreground">
              No entries match "{query.trim()}".
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
