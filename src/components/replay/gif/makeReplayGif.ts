import type { Replay } from "../../../lib/replay";
import { renderReplayGif, type GifEncoder } from "../../../lib/replayGif";
import type { EncoderReply, EncoderRequest } from "./encoderProtocol";

// The browser's side of the GIF, loaded only once someone asks for one: its canvas, its font, the
// viewer's time zone and an encoder in a worker, so the page stays responsive.

const FONT = '"Geist Variable"';

export interface MakeGifOptions {
  featuredKey: string | null;
  signal: AbortSignal;
  onProgress: (done: number) => void;
}

function workerEncoder(signal: AbortSignal) {
  const worker = new Worker(new URL("./encoder.worker.ts", import.meta.url), {
    type: "module",
  });
  const send = (request: EncoderRequest) =>
    new Promise<EncoderReply>((resolve, reject) => {
      const stop = () => reject(new DOMException("Cancelled", "AbortError"));
      if (signal.aborted) return stop();
      signal.addEventListener("abort", stop, { once: true });
      const done = () => signal.removeEventListener("abort", stop);
      worker.onmessage = ({ data }: MessageEvent<EncoderReply>) => {
        done();
        resolve(data);
      };
      worker.onerror = (event) => {
        done();
        reject(new Error(event.message || "The GIF encoder failed."));
      };
      worker.postMessage(
        request,
        request.type === "end" ? [] : [request.data.buffer],
      );
    });
  const encoder: GifEncoder = {
    async palette(data) {
      await send({ type: "palette", data });
    },
    async frame(data, width, height, delayMs) {
      await send({ type: "frame", data, width, height, delayMs });
    },
    async end() {
      const { bytes } = await send({ type: "end" });
      if (!bytes) throw new Error("The GIF encoder returned nothing.");
      return bytes;
    },
  };
  return { encoder, close: () => worker.terminate() };
}

export async function makeReplayGif(
  replay: Replay,
  { featuredKey, signal, onProgress }: MakeGifOptions,
): Promise<Blob> {
  // Every weight the card uses, so none is drawn in a fallback face.
  await Promise.all(
    [400, 500, 600, 700].map((weight) =>
      document.fonts.load(`${weight} 14px ${FONT}`),
    ),
  );
  const { encoder, close } = workerEncoder(signal);
  try {
    const bytes = await renderReplayGif(
      replay,
      {
        featuredKey,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      {
        createCanvas: (width, height) =>
          Object.assign(document.createElement("canvas"), { width, height }),
        fontFamily: `${FONT}, sans-serif`,
        encoder,
        signal,
        onProgress,
      },
    );
    return new Blob([bytes], { type: "image/gif" });
  } finally {
    close();
  }
}
