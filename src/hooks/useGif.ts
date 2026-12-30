import { useEffect, useRef, useState } from "react";
import type { MakeGifOptions } from "../components/replay/gif/makeReplayGif";
import type { Replay, ReplayVip } from "../lib/replay";

export type MakeGif = (
  replay: Replay,
  options: MakeGifOptions,
) => Promise<Blob>;

type State =
  | { phase: "idle" | "choosing" }
  | { phase: "making"; done: number }
  | { phase: "made"; file: File; url: string }
  | { phase: "failed" };

function download(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

const fileName = (replay: Replay, featured: ReplayVip | null) =>
  `replay-${replay.contestId}-${(featured?.name ?? "everyone").replace(/[^\w-]+/g, "-")}.gif`;

/** The GIF's making, from the choice of style to a file in hand. */
export function useGif(
  replay: Replay,
  make: MakeGif,
  shares: (file: File) => boolean,
) {
  const [state, setState] = useState<State>({ phase: "idle" });
  const running = useRef<AbortController | null>(null);
  const url = useRef<string | null>(null);
  const clear = () => {
    running.current?.abort();
    running.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
  };
  useEffect(() => clear, []);

  return {
    state,
    choose() {
      clear();
      setState({ phase: "choosing" });
    },
    close() {
      clear();
      setState({ phase: "idle" });
    },
    async start(featured: ReplayVip | null) {
      clear();
      const controller = new AbortController();
      running.current = controller;
      setState({ phase: "making", done: 0 });
      try {
        const blob = await make(replay, {
          featuredKey: featured?.key ?? null,
          signal: controller.signal,
          onProgress: (done) => {
            if (!controller.signal.aborted) setState({ phase: "making", done });
          },
        });
        if (controller.signal.aborted) return;
        const file = new File([blob], fileName(replay, featured), {
          type: "image/gif",
        });
        url.current = URL.createObjectURL(file);
        setState({ phase: "made", file, url: url.current });
        // A share needs a fresh tap, which making the GIF has outlasted; so it gets its own button.
        if (!shares(file)) download(url.current, file.name);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setState({ phase: "failed" });
      }
    },
  };
}
