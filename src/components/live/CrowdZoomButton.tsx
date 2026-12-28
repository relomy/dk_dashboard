/**
 * Switches the crowd between the zoomed and the full range, at the right edge where the hidden entries
 * are. Its own row under the axis, so it covers neither the dots nor the labels and takes no drag.
 */
export function CrowdZoomButton({
  full,
  higher,
  vips,
  toggle,
}: {
  full: boolean;
  higher: number;
  /** How many of the higher entries are VIPs, whose pins the zoom hides. */
  vips: number;
  toggle: () => void;
}) {
  const count = higher.toLocaleString("en-US");
  const named = `${vips} ${vips === 1 ? "VIP" : "VIPs"}`;
  const text = full ? "Zoom in" : `${count} higher${vips ? ` · ${named}` : ""}`;
  return (
    // The 2px keeps the touch area off what is tappable under the panel.
    <div className="mb-0.5 flex h-7 justify-end md:hidden">
      <button
        type="button"
        onClick={toggle}
        // Starts with the visible words, so voice control can match them.
        aria-label={
          full ? "Zoom in to the cash line" : `${text}, show the full range`
        }
        // Drawn 28px high, but 44px to the touch: the rest reaches down and sideways, never up.
        className="relative flex h-7 items-center gap-1.5 rounded-sm text-[13px] font-medium text-(--panel-dim) tabular-nums whitespace-nowrap after:absolute after:-inset-x-3 after:top-0 after:-bottom-4"
      >
        {text}
        {full ? null : (
          <svg
            aria-hidden="true"
            viewBox="0 0 8 14"
            className="h-2.5 w-1.5 shrink-0 fill-none stroke-current"
            strokeWidth="2"
          >
            <path d="m1 1 6 6-6 6" />
          </svg>
        )}
      </button>
    </div>
  );
}
