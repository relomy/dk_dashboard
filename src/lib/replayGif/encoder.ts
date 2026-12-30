import * as gifenc from "gifenc";

// gifenc's Node build is CommonJS whose names an ES import can't see; there they are on `default`.
const { applyPalette, GIFEncoder, quantize } =
  "GIFEncoder" in gifenc
    ? gifenc
    : (gifenc as { default: typeof gifenc }).default;

/** Where frames go to become a GIF. May answer later, as one in a worker does. */
export interface GifEncoder {
  /** Called once, first, with pixels that between them show every colour. */
  palette(pixels: Uint8ClampedArray): void | Promise<void>;
  frame(
    pixels: Uint8ClampedArray,
    width: number,
    height: number,
    delayMs: number,
  ): void | Promise<void>;
  end(): Uint8Array<ArrayBuffer> | Promise<Uint8Array<ArrayBuffer>>;
}

/** Encodes on the calling thread. */
export function createEncoder() {
  const gif = GIFEncoder();
  let colours: number[][] = [];
  /** The index of "as the frame before", one past the colours. */
  let unchanged = 0;
  let shown: Uint8Array | null = null;
  return {
    palette(pixels) {
      colours = quantize(pixels, 255);
      unchanged = colours.length;
      colours.push([255, 0, 255]);
    },
    frame(pixels, width, height, delayMs) {
      const index = applyPalette(pixels, colours.slice(0, unchanged));
      // Only changed pixels are written; the rest keep the previous frame.
      const out = index.slice();
      if (shown)
        for (let pixel = 0; pixel < out.length; pixel += 1)
          if (out[pixel] === shown[pixel]) out[pixel] = unchanged;
      gif.writeFrame(out, width, height, {
        palette: shown ? undefined : colours,
        delay: delayMs,
        transparent: shown !== null,
        transparentIndex: unchanged,
        dispose: 1,
        repeat: 0,
      });
      shown = index;
    },
    end() {
      gif.finish();
      return gif.bytes();
    },
  } satisfies GifEncoder;
}
