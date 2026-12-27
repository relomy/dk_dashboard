import { PIN_AREA, type CrowdLayout } from "../../lib/crowdLayout";
import { vipColorToken } from "./presentation";

const BAND_HEIGHT = 26;
/** Where a pin's stem leaves it. */
const STEM_TOP = 27;

export interface CrowdPaint {
  layout: CrowdLayout;
  /** The score whose pile is lit. */
  lit: number | null;
  selectedVip: number | null;
  /** The pointer's x while the crowd is being read. */
  scrub: number | null;
}

const cents = (value: number) => Math.round(value * 100);

function dots(
  context: CanvasRenderingContext2D,
  { layout, lit }: CrowdPaint,
  color: (name: string) => string,
) {
  const colors = {
    cashing: color("--cashing"),
    below: color("--non-cashing"),
    none: color("--foreground"),
  };
  const litCents = lit === null ? null : cents(lit);
  const level = layout.dots[0]?.score === null;
  for (const dot of layout.dots) {
    const isLit =
      litCents !== null && dot.score !== null && cents(dot.score) === litCents;
    context.globalAlpha = level ? 0.4 : isLit ? 1 : dot.cashing ? 0.5 : 0.42;
    context.fillStyle =
      dot.cashing === null
        ? colors.none
        : dot.cashing
          ? colors.cashing
          : colors.below;
    context.beginPath();
    context.arc(dot.x, dot.y, layout.pitch * 0.39, 0, 7);
    context.fill();
  }
}

/** The low hatched band over the scores the feed's standings do not reach. */
function band(
  context: CanvasRenderingContext2D,
  { height, bandEnd }: CrowdLayout,
  stroke: string,
) {
  const bottom = height - 1;
  context.save();
  context.beginPath();
  context.rect(0, bottom - BAND_HEIGHT, Math.max(0, bandEnd - 3), BAND_HEIGHT);
  context.clip();
  context.strokeStyle = stroke;
  context.globalAlpha = 0.38;
  context.lineWidth = 1;
  for (let x = -30; x < bandEnd + 30; x += 6) {
    context.beginPath();
    context.moveTo(x, bottom);
    context.lineTo(x + BAND_HEIGHT, bottom - BAND_HEIGHT);
    context.stroke();
  }
  context.restore();
}

/** Each VIP's stem and dot, the selected one on top. */
function stems(
  context: CanvasRenderingContext2D,
  { layout, selectedVip }: CrowdPaint,
  color: (name: string) => string,
) {
  const ink = color("--foreground");
  const ordered = [...layout.pins].sort(
    (a, b) => Number(a.vip === selectedVip) - Number(b.vip === selectedVip),
  );
  for (const pin of ordered) {
    const on = pin.vip === selectedVip;
    context.strokeStyle = ink;
    context.globalAlpha = on ? 0.95 : 0.4;
    context.lineWidth = on ? 1.5 : 1;
    context.beginPath();
    context.moveTo(pin.x, STEM_TOP);
    context.lineTo(pin.dotX, Math.min(pin.dotY - 4, PIN_AREA - 4));
    context.lineTo(pin.dotX, pin.dotY);
    context.stroke();
  }
  for (const pin of ordered) {
    const on = pin.vip === selectedVip;
    context.globalAlpha = 1;
    context.fillStyle = color("--panel-bg");
    context.beginPath();
    context.arc(pin.dotX, pin.dotY, on ? 6 : 4.5, 0, 7);
    context.fill();
    context.fillStyle = color(vipColorToken(pin.vip));
    context.beginPath();
    context.arc(pin.dotX, pin.dotY, on ? 4.5 : 3, 0, 7);
    context.fill();
    if (on) {
      context.strokeStyle = ink;
      context.lineWidth = 1.5;
      context.stroke();
    }
  }
}

/** Draws the crowd, sizing the canvas to it. Colors come from the theme tokens in force on the canvas. */
export function drawCrowd(canvas: HTMLCanvasElement, paint: CrowdPaint) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const { layout, scrub } = paint;
  const { width, height, lineX } = layout;
  const ratio = Math.max(2, window.devicePixelRatio || 1);
  const pixels = [Math.round(width * ratio), Math.round(height * ratio)];
  if (canvas.width !== pixels[0] || canvas.height !== pixels[1])
    [canvas.width, canvas.height] = pixels;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const style = getComputedStyle(canvas);
  const color = (name: string) => style.getPropertyValue(name).trim();

  if (layout.bandEnd > 0) band(context, layout, color("--panel-dim"));
  context.fillStyle = color("--foreground");
  context.globalAlpha = 0.25;
  context.fillRect(0, height - 1, width, 1);
  dots(context, paint, color);
  context.globalAlpha = 1;
  const top = PIN_AREA - 6;
  if (lineX !== null) {
    context.fillStyle = color("--cash-line");
    context.fillRect(lineX - 1, top, 2, height - 1 - top);
  }
  stems(context, paint, color);
  if (scrub !== null) {
    context.globalAlpha = 0.9;
    context.fillStyle = color("--foreground");
    context.fillRect(scrub - 0.5, top, 1, height - 1 - top);
  }
  context.globalAlpha = 1;
}
