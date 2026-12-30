import type { Replay } from "../replay";
import { replay, vip } from "./replayTestKit";

/** One VIP and one lineup for each of `points`, on the line at 100; `points` says where each stands. */
export function against(points: ((step: number) => number)[]): Replay {
  const steps = 30;
  const each = <T>(value: (step: number) => T) =>
    Array.from({ length: steps }, (_, step) => value(step));
  return replay({
    steps: each((step) => ({
      at: new Date(Date.UTC(2026, 11, 20, 18, step * 5)).toISOString(),
      cashPoints: 100,
      gapBefore: false,
    })),
    vips: points.map((at, index) =>
      vip({
        key: `v${index + 1}`,
        name: `vip_${index + 1}`,
        points: each(at),
        rank: each(() => index + 1),
        lineups: [
          {
            fromStep: 0,
            slots: [{ slot: "FLEX", playerKey: `p${index}`, multiplier: 1 }],
          },
        ],
      }),
    ),
  });
}

/** One VIP's turning point at a step, naming a player. */
export const reason = (
  step: number,
  name: string,
  over: { into?: boolean; rostered?: boolean } = {},
) => ({
  step,
  kind: over.into ? ("into_cash" as const) : ("out_of_cash" as const),
  margin: 0,
  player: {
    playerKey: name,
    name,
    gained: 2.3,
    rostered: over.rostered ?? true,
    ownershipPct: 40,
  },
});

/** Two VIPs who drop together at step 10, beside one who stays in, each with their own reason. */
export function dropped(...names: [string, string]): Replay {
  const drop = (step: number) => (step < 10 ? 110 : 90);
  const found = against([drop, drop, () => 120]);
  names.forEach((name, index) => {
    const mover = found.vips[index];
    if (mover) mover.turningPoints = [reason(10, name)];
  });
  return found;
}
