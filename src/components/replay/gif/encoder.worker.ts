import { createEncoder } from "../../../lib/replayGif/encoder";
import type { EncoderReply, EncoderRequest } from "./encoderProtocol";

// The GIF encoder off the main thread. Every request gets one reply.

const encoder = createEncoder();

const reply = (message: EncoderReply, transfer: Transferable[] = []) =>
  self.postMessage(message, { transfer });

self.addEventListener(
  "message",
  ({ data: request }: MessageEvent<EncoderRequest>) => {
    if (request.type === "end") {
      const bytes = encoder.end();
      reply({ bytes }, [bytes.buffer]);
      return;
    }
    if (request.type === "palette") encoder.palette(request.data);
    else
      encoder.frame(
        request.data,
        request.width,
        request.height,
        request.delayMs,
      );
    reply({ bytes: null });
  },
);
