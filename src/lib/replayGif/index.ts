import type { Replay } from "../replay";
import { replayCard } from "./card";
import { createEncoder, type GifEncoder } from "./encoder";
import { canvasPen, type CardContext } from "./pen";
import { gifPlan, type GifShot } from "./plan";

// A replay as an animated GIF. Nothing here needs a page: the caller brings the canvas and the
// font, so the app's button and a script draw the same card.

export { createEncoder, type GifEncoder } from "./encoder";
export type { CardContext } from "./pen";

/** Twice the card's size, sharp on a phone. */
const SCALE = 2;
/** How many frames the palette is taken from. */
const SAMPLES = 6;

export interface GifCanvas {
  getContext(
    kind: "2d",
    options?: { willReadFrequently: boolean },
  ): CardContext | null;
}

export interface GifOptions {
  /** A VIP's key; null shows everyone as equals. */
  featuredKey: string | null;
  /** IANA name, for every time shown. */
  timeZone: string;
}

export interface GifHost {
  createCanvas: (width: number, height: number) => GifCanvas;
  /** A CSS font-family already loaded on those canvases, weights 400 to 700. */
  fontFamily: string;
  encoder?: GifEncoder;
  signal?: AbortSignal;
  /** How far along, from 0 to 1. */
  onProgress?: (done: number) => void;
}

function contextOf(canvas: GifCanvas) {
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No 2D canvas to draw the GIF on.");
  return context;
}

/** Frames spread through the GIF, its pauses favoured: those are what names every colour. */
function samples(shots: GifShot[]): number[] {
  const paused = shots.flatMap((shot, index) =>
    shot.caption === null ? [] : [index],
  );
  return Array.from({ length: SAMPLES }, (_, sample) => {
    const part = sample / (SAMPLES - 1);
    const from = sample % 2 === 1 && paused.length > 0 ? paused : null;
    return from
      ? (from[Math.round(part * (from.length - 1))] ?? 0)
      : Math.round(part * (shots.length - 1));
  });
}

export async function renderReplayGif(
  replay: Replay,
  { featuredKey, timeZone }: GifOptions,
  {
    createCanvas,
    fontFamily,
    encoder = createEncoder(),
    signal,
    onProgress,
  }: GifHost,
): Promise<Uint8Array<ArrayBuffer>> {
  const found = replay.vips.findIndex(({ key }) => key === featuredKey);
  if (featuredKey !== null && found === -1)
    throw new Error(`The replay has no VIP ${featuredKey} to feature.`);
  const plan = gifPlan(replay, found === -1 ? null : found);
  const measure = canvasPen(contextOf(createCanvas(1, 1)), fontFamily);
  const card = replayCard(replay, plan, timeZone, measure);
  const width = card.width * SCALE;
  const height = card.height * SCALE;
  const context = contextOf(createCanvas(width, height));
  context.scale(SCALE, SCALE);
  const pen = canvasPen(context, fontFamily);
  const pixels = () => context.getImageData(0, 0, width, height).data;

  const sampled = samples(plan.shots);
  const frameBytes = width * height * 4;
  const pool = new Uint8ClampedArray(sampled.length * frameBytes);
  const sample = card.painter(pen);
  sampled.forEach((index, position) => {
    const shot = plan.shots[index];
    if (!shot) return;
    sample(shot, true);
    pool.set(pixels(), position * frameBytes);
  });
  await encoder.palette(pool);

  const draw = card.painter(pen);
  for (const [index, shot] of plan.shots.entries()) {
    signal?.throwIfAborted();
    // A resting frame has its rows where they belong; only the moving ones slide.
    draw(shot, index === 0 || shot.delayMs > 200);
    // One frame with the encoder at a time, so pixels don't pile up in memory.
    // oxlint-disable-next-line no-await-in-loop -- frames are sent one by one, on purpose
    await encoder.frame(pixels(), width, height, shot.delayMs);
    onProgress?.((index + 1) / plan.shots.length);
  }
  return encoder.end();
}
