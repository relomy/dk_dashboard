import { describe, expect, it } from "vitest";
import { describeFreshness, type FreshnessInput } from "../snapshotStatus";
import { SNAPSHOT_STALE_AFTER_MS } from "../pollInterval";
import type { SportStatus } from "../types";

const SNAPSHOT_AT = "2026-10-04T12:00:00Z";
const AT = Date.parse(SNAPSHOT_AT);

type ContestState = "live" | "completed" | "upcoming";

function snap(
  sport: { status?: SportStatus; states?: ContestState[] },
  snapshotAt = SNAPSHOT_AT,
) {
  return {
    snapshot_at: snapshotAt,
    sports: {
      golf: {
        status: sport.status ?? "ok",
        contests: (sport.states ?? ["live"]).map((state) => ({ state })),
      },
    },
  } satisfies FreshnessInput;
}

describe("describeFreshness", () => {
  it("is ok for a fresh live sport", () => {
    const result = describeFreshness(snap({}), AT + 1_000);
    expect(result.sports).toEqual({ golf: "ok" });
    expect(result.hasLiveStale).toBe(false);
  });

  it("goes stale for a live sport at the threshold, not just under it", () => {
    const s = snap({});
    expect(
      describeFreshness(s, AT + SNAPSHOT_STALE_AFTER_MS - 1).sports.golf,
    ).toBe("ok");
    const at = describeFreshness(s, AT + SNAPSHOT_STALE_AFTER_MS);
    expect(at.sports.golf).toBe("stale");
    expect(at.hasLiveStale).toBe(true);
    expect(
      describeFreshness(s, AT + SNAPSHOT_STALE_AFTER_MS + 1).sports.golf,
    ).toBe("stale");
  });

  it("does not age a sport out without a live contest", () => {
    const result = describeFreshness(
      snap({ states: ["completed", "upcoming"] }),
      AT + 3 * SNAPSHOT_STALE_AFTER_MS,
    );
    expect(result.sports.golf).toBe("ok");
    expect(result.hasLiveStale).toBe(false);
  });

  it("does not age a sport with no contests at all", () => {
    const result = describeFreshness(
      snap({ states: [] }),
      AT + 3 * SNAPSHOT_STALE_AFTER_MS,
    );
    expect(result.sports.golf).toBe("ok");
    expect(result.hasLiveStale).toBe(false);
  });

  it("honours the producer stale flag at any age and raises the banner when live", () => {
    const result = describeFreshness(
      snap({ status: "stale" }),
      AT + 15 * 60_000,
    );
    expect(result.sports.golf).toBe("stale");
    expect(result.hasLiveStale).toBe(true);
    expect(describeFreshness(snap({ status: "stale" }), AT).hasLiveStale).toBe(
      true,
    );
  });

  it("marks a producer-stale sport with no live contest stale but not live-stale", () => {
    const result = describeFreshness(
      snap({ status: "stale", states: ["completed"] }),
      AT,
    );
    expect(result.sports.golf).toBe("stale");
    expect(result.hasLiveStale).toBe(false);
  });

  it("lets error win over age", () => {
    const result = describeFreshness(
      snap({ status: "error" }),
      AT + 2 * SNAPSHOT_STALE_AFTER_MS,
    );
    expect(result.sports.golf).toBe("error");
    expect(result.hasLiveStale).toBe(false);
  });

  it("with an unparsable timestamp, ages nothing but still honours the producer flag", () => {
    const ok = describeFreshness(snap({}, "not a date"), AT);
    expect(ok.ageSeconds).toBeNull();
    expect(ok.sports.golf).toBe("ok");
    expect(ok.hasLiveStale).toBe(false);

    const stale = describeFreshness(snap({ status: "stale" }, "nope"), AT);
    expect(stale.ageSeconds).toBeNull();
    expect(stale.hasLiveStale).toBe(true);
  });

  it("treats a future timestamp as fresh with age 0", () => {
    const result = describeFreshness(snap({}), AT - 60_000);
    expect(result.sports.golf).toBe("ok");
    expect(result.ageSeconds).toBe(0);
  });

  it("floors age to whole seconds", () => {
    expect(describeFreshness(snap({}), AT + 59_999).ageSeconds).toBe(59);
    expect(describeFreshness(snap({}), AT + 60_000).ageSeconds).toBe(60);
  });

  it("reports hasLiveStale when any one sport is live and stale", () => {
    const snapshot: FreshnessInput = {
      snapshot_at: SNAPSHOT_AT,
      sports: {
        mlb: { status: "ok", contests: [{ state: "completed" }] },
        golf: { status: "stale", contests: [{ state: "live" }] },
      },
    };
    const result = describeFreshness(snapshot, AT);
    expect(result.sports).toEqual({ mlb: "ok", golf: "stale" });
    expect(result.hasLiveStale).toBe(true);
  });
});
