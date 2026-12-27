import { act, screen } from "@testing-library/react";
import { vi } from "vitest";
import ended from "../../public/mock/results/replay/900000005.json";
import running from "../../public/mock/results/replay/300400.json";
import ten from "../../public/mock/results/replay/900000004.json";

export const MINUTE = 60_000;

/** Three VIPs, 1:00 PM to 5:40 PM in New York, still running. */
export const liveReplay = () => structuredClone(running);
export const tenVipReplay = () => structuredClone(ten);
/** A live file that has seen its contest end. */
export const endedReplay = () => structuredClone(ended);

type Running = ReturnType<typeof liveReplay>;
export type LiveFile = Omit<Running, "completed_at" | "players"> & {
  completed_at: string | null;
  players: Record<string, Running["players"][keyof Running["players"]]>;
};

const changed = <T extends object>(item: T, change: Partial<T>): T => ({
  ...item,
  ...change,
});

/** The file as it stood with only the steps listed, renumbering everything that points at one. */
export function onlySteps(file: LiveFile, kept: number[]): LiveFile {
  const cut = <T>(values: T[]) =>
    values.filter((_, step) => kept.includes(step));
  const to = (step: number) => kept.findIndex((at) => at >= step);
  return {
    ...file,
    steps: cut(file.steps),
    players: Object.fromEntries(
      Object.entries(file.players).map(([key, player]) => [
        key,
        changed(player, {
          points: cut(player.points),
          status: cut(player.status),
        }),
      ]),
    ),
    vips: file.vips.map((vip) =>
      changed(vip, {
        points: cut(vip.points),
        rank: cut(vip.rank),
        lineups: vip.lineups
          .map((lineup) => changed(lineup, { from_step: to(lineup.from_step) }))
          .filter((lineup) => lineup.from_step >= 0),
        turning_points: vip.turning_points
          .filter((point) => kept.includes(point.step))
          .map((point) => changed(point, { step: to(point.step) })),
      }),
    ),
  };
}

/** The file as it stood `back` updates ago. */
export const updatesAgo = (file: LiveFile, back: number) =>
  onlySteps(
    file,
    file.steps.map((_, step) => step).slice(0, file.steps.length - back),
  );

export const lastAt = (file: LiveFile) => Date.parse(file.steps.at(-1)!.at);

/** Sets the clock `ms` after the file's last step, before anything renders. */
export function clockAfter(file: LiveFile, ms: number) {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(lastAt(file) + ms);
}

export const after = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

export const ready = () => screen.findByRole("slider");

/** Gives the page storage; `vi.unstubAllGlobals` takes it away. */
export function stubStorage() {
  const stored = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  });
}

/** A stored Seen mark for the file's contest, as the Shifts feed writes one. */
export function seenMark(file: LiveFile, at: string, name?: string) {
  const digest = {
    at: Date.parse(at),
    snapshotAt: at,
    contestKey: `${name ?? file.contest_name}|${file.start_time}`,
    contestState: "live",
    cashLine: { points: 0, rank: 1 },
    vips: [],
  };
  const state = JSON.stringify({
    contestKey: digest.contestKey,
    seen: digest,
    last: digest,
    log: [],
  });
  localStorage.setItem("dk_dashboard_shifts_nfl", state);
  return state;
}
