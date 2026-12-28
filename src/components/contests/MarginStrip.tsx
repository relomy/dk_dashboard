import { bestMargin } from "../../lib/contestList";
import { formatPoints } from "../../lib/format";

/** Signed with a true minus sign: "+12.98", "−3.70". */
function signed(margin: number): string {
  return `${margin < 0 ? "−" : "+"}${formatPoints(Math.abs(margin))}`;
}

/** The best VIP's margin over a line with a dot per VIP; the cash line is the middle mark. */
export function MarginStrip({ margins }: { margins: (number | null)[] }) {
  const best = bestMargin(margins);
  if (best === null) return null;
  const known = margins.filter((margin) => margin !== null);
  const widest = Math.max(...known.map(Math.abs)) || 1;
  return (
    <span className="block text-right">
      <span className="text-[15px] font-semibold">
        <span className="text-xs font-normal text-muted-foreground">best</span>{" "}
        <span className={best < 0 ? "text-non-cashing" : "text-cashing"}>
          {signed(best)}
        </span>
      </span>
      <svg
        aria-hidden="true"
        viewBox="0 0 104 16"
        className="mt-1 ml-auto block h-4 w-[104px] max-[360px]:w-20"
      >
        <path d="M2 12H102" className="stroke-foreground/20" />
        <path d="M52 1V15" strokeWidth="2" className="stroke-cash-line" />
        {known.map((margin, index) => (
          <circle
            // oxlint-disable-next-line react/no-array-index-key -- The dots have no identity of their own.
            key={index}
            cx={52 + (margin / widest) * 46}
            cy="12"
            r="3.5"
            className={`stroke-background ${margin < 0 ? "fill-non-cashing" : "fill-cashing"}`}
          />
        ))}
      </svg>
    </span>
  );
}
