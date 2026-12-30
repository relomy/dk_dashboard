import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { SaveGif } from "../components/replay/SaveGif";
import { parseReplay } from "../lib/replay";
import { endedReplay, liveReplay } from "./replayLiveKit";
import {
  fullReplay,
  partialReplay,
  renderReplay,
  stubReplay,
} from "./replayRouteKit";
import { json } from "./myContestsTestKit";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const button = () => screen.queryByRole("button", { name: "Save GIF" });

it.each([
  ["a finished replay", fullReplay, "900000001", true],
  ["a live file that saw the end", endedReplay, "900000005", true],
  ["a running contest", liveReplay, "300400", false],
  ["a replay that stops early", partialReplay, "900000003", false],
])("offers Save GIF for %s: %#", async (_, file, id, offered) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // Within minutes of the running file's last update.
  vi.setSystemTime(new Date(liveReplay().steps.at(-1)!.at));
  stubReplay(() => json(file()));
  renderReplay("", id);
  await screen.findByRole("slider");
  expect(button() !== null).toBe(offered);
});

const found = parseReplay(fullReplay());
const chosen = found.vips[1]!;

function open(make: Parameters<typeof SaveGif>[0]["make"]) {
  URL.createObjectURL = vi.fn(() => "blob:gif");
  URL.revokeObjectURL = vi.fn();
  render(<SaveGif replay={found} vip={chosen} make={make} />);
  fireEvent.click(screen.getByRole("button", { name: "Save GIF" }));
}

it.each([
  ["Everyone", null, "replay-900000001-everyone.gif"],
  [`Feature ${chosen.name}`, chosen.key, `replay-900000001-${chosen.name}.gif`],
])("makes and downloads the %s style", async (name, key, file) => {
  const downloads: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    downloads.push(this.download);
  });
  const make = vi.fn(async () => new Blob(["GIF"]));
  open(make);
  fireEvent.click(screen.getByRole("button", { name }));
  expect(await screen.findByRole("status")).toHaveTextContent("GIF saved");
  expect(make).toHaveBeenCalledWith(
    found,
    expect.objectContaining({ featuredKey: key }),
  );
  expect(downloads).toEqual([file]);
});

it("offers the share sheet on a touch screen, from a fresh tap", async () => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const share = vi.fn(async () => {});
  vi.stubGlobal("navigator", { canShare: () => true, share });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
  open(async () => new Blob(["GIF"]));
  fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
  fireEvent.click(await screen.findByRole("button", { name: "Share GIF" }));
  expect(share).toHaveBeenCalledOnce();
  expect(click).not.toHaveBeenCalled();
});

it("shows progress, then says when it fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let fail = () => {};
  open((_, { onProgress }) => {
    onProgress(0.4);
    return new Promise((_resolve, reject) => {
      fail = () => reject(new Error("no memory"));
    });
  });
  fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
  expect(screen.getByRole("progressbar")).toHaveAttribute("value", "40");
  fail();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not make the GIF",
  );
});

it("downloads with a mouse even where the browser could share", async () => {
  vi.stubGlobal("navigator", { canShare: () => true });
  const click = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  open(async () => new Blob(["GIF"]));
  fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
  expect(await screen.findByRole("status")).toHaveTextContent("GIF saved");
  expect(screen.queryByRole("button", { name: "Share GIF" })).toBeNull();
  expect(click).toHaveBeenCalledOnce();
});

it.each([
  ["AbortError", false],
  ["NotAllowedError", true],
])("after a share ends in %s, says it failed: %s", async (name, said) => {
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const share = vi.fn(() => Promise.reject(new DOMException("no", name)));
  vi.stubGlobal("navigator", { canShare: () => true, share });
  vi.spyOn(console, "error").mockImplementation(() => {});
  open(async () => new Blob(["GIF"]));
  fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
  fireEvent.click(await screen.findByRole("button", { name: "Share GIF" }));
  await act(async () => {});
  expect(screen.queryByRole("alert") !== null).toBe(said);
});

it("cancels a GIF being made, and saves nothing", async () => {
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click");
  let finish = () => {};
  let signal: AbortSignal | undefined;
  open((_, options) => {
    signal = options.signal;
    return new Promise((resolve) => {
      finish = () => resolve(new Blob(["GIF"]));
    });
  });
  fireEvent.click(screen.getByRole("button", { name: "Everyone" }));
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(signal?.aborted).toBe(true);
  await act(async () => finish());
  expect(click).not.toHaveBeenCalled();
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getByRole("button", { name: "Save GIF" })).toBeVisible();
});
