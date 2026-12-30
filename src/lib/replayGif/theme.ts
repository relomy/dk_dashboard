// The app's Dark theme (`src/tailwind.css`), written out: a GIF is drawn where there may be no page.

const VIPS = [
  "oklch(0.618 0.25 292.717)",
  "oklch(0.715 0.143 215.221)",
  "oklch(0.667 0.295 322.15)",
  "oklch(0.609 0.233 277.117)",
  "oklch(0.704 0.14 182.503)",
  "oklch(0.714 0.203 305.504)",
];

export const THEME = {
  background: "oklch(0.155 0.004 130)",
  foreground: "oklch(0.975 0.004 120)",
  muted: "oklch(0.735 0.008 120)",
  raised: "oklch(0.269 0 0)",
  border: "oklch(1 0 0 / 10%)",
  cashing: "oklch(0.845 0.148 130)",
  miss: "oklch(0.755 0.135 14)",
  cashLine: "oklch(0.879 0.169 91.605)",
  /** By the VIP's place in the file, as the page colours them. */
  vip: (index: number) => VIPS[index % VIPS.length] ?? "",
};

export type Theme = typeof THEME;
