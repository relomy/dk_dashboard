import type { ValueIcon } from "../../lib/types";

// The rows' drawn icons; emoji render differently on every phone.

const HOT_PATH =
  "M6.9.4c.4 2.6 3.9 4.2 3.9 7.9A4.5 4.5 0 0 1 6.3 13 4.5 4.5 0 0 1 1.8 8.5c0-1.7.9-2.9 1.7-3.7.2 1 .7 1.6 1.3 1.8C4.6 4.2 5.3 1.9 6.9.4";
const COLD_PATH =
  "M7 1v12M1.8 4l10.4 6M12.2 4 1.8 10M5.3 1.9 7 3.5l1.7-1.6M5.3 12.1 7 10.5l1.7 1.6";

export function HeatIcon({ icon }: { icon: ValueIcon | null }) {
  if (icon === "fire") {
    return (
      <svg
        role="img"
        aria-label="Hot"
        width="13"
        height="14"
        viewBox="0 0 13 14"
        className="shrink-0 self-center fill-pos-orange"
      >
        <path d={HOT_PATH} />
      </svg>
    );
  }
  if (icon === "ice") {
    return (
      <svg
        role="img"
        aria-label="Cold"
        width="14"
        height="14"
        viewBox="0 0 14 14"
        className="shrink-0 self-center fill-none stroke-value-great"
        strokeWidth="1.3"
      >
        <path d={COLD_PATH} />
      </svg>
    );
  }
  return null;
}

export function LockIcon() {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="15"
      viewBox="0 0 14 15"
      className="shrink-0 fill-none stroke-muted-foreground"
      strokeWidth="1.4"
    >
      <rect x="2" y="6.5" width="10" height="7" rx="1.8" />
      <path d="M4.3 6.5V4.3a2.7 2.7 0 0 1 5.4 0v2.2" />
    </svg>
  );
}

export function SortChevrons() {
  return (
    <svg
      aria-hidden="true"
      width="9"
      height="12"
      viewBox="0 0 9 12"
      className="fill-none stroke-current"
      strokeWidth="1.4"
    >
      <path d="M1.5 4 4.5 1l3 3M1.5 8l3 3 3-3" />
    </svg>
  );
}
