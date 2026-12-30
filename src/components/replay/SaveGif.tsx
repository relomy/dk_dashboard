import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import type { Replay, ReplayVip } from "../../lib/replay";
import type { MakeGifOptions } from "./gif/makeReplayGif";

type MakeGif = (replay: Replay, options: MakeGifOptions) => Promise<Blob>;

/** The drawing and the encoder arrive with the first GIF asked for. */
const loadAndMake: MakeGif = async (replay, options) => {
  const { makeReplayGif } = await import("./gif/makeReplayGif");
  return makeReplayGif(replay, options);
};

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
function useGif(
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

/** Whether to offer the system share sheet: on a touch screen whose browser can share the file. */
function useShares() {
  const touch = useMediaQuery("(pointer: coarse)");
  return (file: File) =>
    touch && navigator.canShare?.({ files: [file] }) === true;
}

function Made({
  file,
  url,
  shares,
  onDone,
}: {
  file: File;
  url: string;
  shares: boolean;
  onDone: () => void;
}) {
  const size = `${(file.size / 1_000_000).toFixed(1)} MB`;
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="status" className="text-sm">
        {shares ? `GIF ready, ${size}.` : `GIF saved, ${size}.`}
      </p>
      <img
        src={url}
        alt="The replay as a GIF"
        className="w-full max-w-60 rounded-lg border"
      />
      <div className="flex flex-wrap gap-2">
        {shares ? (
          <Button
            type="button"
            onClick={() => {
              // Closing the share sheet rejects, which is not a failure.
              void navigator.share({ files: [file] }).catch(() => {});
            }}
          >
            Share GIF
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <a href={url} download={file.name}>
            Download
          </a>
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Close
        </Button>
      </div>
    </div>
  );
}

/** "Save GIF" on a finished replay: pick a style, wait, then share or download it. */
export function SaveGif({
  replay,
  vip,
  make = loadAndMake,
}: {
  replay: Replay;
  vip: ReplayVip;
  make?: MakeGif;
}) {
  const shares = useShares();
  const { state, choose, close, start } = useGif(replay, make, shares);
  const percent = state.phase === "making" ? Math.round(state.done * 100) : 0;
  return (
    <section aria-label="Save GIF" className="px-4 pt-3 max-md:px-1 md:px-7">
      {state.phase === "idle" ? (
        <Button type="button" variant="outline" onClick={choose}>
          Save GIF
        </Button>
      ) : null}
      {state.phase === "choosing" ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="w-full text-sm text-muted-foreground">
            What should the GIF show?
          </p>
          <Button type="button" autoFocus onClick={() => void start(null)}>
            Everyone
          </Button>
          <Button
            type="button"
            className="h-auto max-w-full py-2 whitespace-normal"
            onClick={() => void start(vip)}
          >
            Feature {vip.name}
          </Button>
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
        </div>
      ) : null}
      {state.phase === "making" ? (
        <div className="flex items-center gap-3">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
            Making the GIF, {percent}%
            <progress
              max={100}
              value={percent}
              className="h-2 w-full accent-foreground"
            />
          </label>
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
        </div>
      ) : null}
      {state.phase === "made" ? (
        <Made
          file={state.file}
          url={state.url}
          shares={shares(state.file)}
          onDone={close}
        />
      ) : null}
      {state.phase === "failed" ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <p className="w-full">
            Could not make the GIF. Try again, or close other tabs first.
          </p>
          <Button type="button" variant="outline" onClick={choose}>
            Try again
          </Button>
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
        </div>
      ) : null}
    </section>
  );
}
