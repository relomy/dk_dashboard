import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useGif, type MakeGif } from "../../hooks/useGif";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import type { Replay, ReplayVip } from "../../lib/replay";

/** The drawing and the encoder arrive with the first GIF asked for. */
const loadAndMake: MakeGif = async (replay, options) => {
  const { makeReplayGif } = await import("./gif/makeReplayGif");
  return makeReplayGif(replay, options);
};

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
  const [unshared, setUnshared] = useState(false);
  const share = async () => {
    setUnshared(false);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the share sheet rejects this way, which is not a failure.
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error(error);
      setUnshared(true);
    }
  };
  return (
    <div className="flex flex-col items-start gap-3">
      <p role="status" className="text-sm">
        {shares ? `GIF ready, ${size}.` : `GIF saved, ${size}.`}
      </p>
      {unshared ? (
        <p role="alert" className="text-sm">
          Could not share the GIF. Use Download instead.
        </p>
      ) : null}
      <img
        src={url}
        alt="The replay as a GIF"
        className="w-full max-w-60 rounded-lg border"
      />
      <div className="flex flex-wrap gap-2">
        {shares ? (
          <Button type="button" onClick={() => void share()}>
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
