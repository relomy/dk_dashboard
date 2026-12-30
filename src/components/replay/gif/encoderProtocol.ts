export type EncoderRequest =
  | { type: "palette"; data: Uint8ClampedArray }
  | {
      type: "frame";
      data: Uint8ClampedArray;
      width: number;
      height: number;
      delayMs: number;
    }
  | { type: "end" };

/** `bytes` is the finished GIF, given only in reply to `end`. */
export interface EncoderReply {
  bytes: Uint8Array<ArrayBuffer> | null;
}
