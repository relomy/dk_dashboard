// The app's Dark theme (`src/tailwind.css`), written out: a GIF is drawn where there may be no page.

// The GIF's own line colours, far enough apart to tell at phone size. None is the green, rose or
// amber that mean cashing, missing and the cash line.
const LINES = [
  "oklch(0.76 0.13 215)", // cyan
  "oklch(0.73 0.17 52)", // orange
  "oklch(0.65 0.23 295)", // violet
  "oklch(0.91 0.01 260)", // white
  "oklch(0.7 0.26 340)", // magenta
  "oklch(0.58 0.2 258)", // blue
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
  /** By the order the lines are first drawn. */
  line: (index: number) => LINES[index % LINES.length] ?? "",
};

export type Theme = typeof THEME;
