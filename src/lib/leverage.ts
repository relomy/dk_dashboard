import type { LiveFieldRemaining, LiveModel, LiveVip } from "./liveModel";

// Each VIP against the field, shared by the Leverage tab and the desktop rail.

export interface LeverageRow {
  vip: LiveVip;
  own: number | null;
  field: number | null;
  partial: boolean;
  uniquenessDeltaPct: number | null;
}

/**
 * A VIP with a leverage row is compared on that row's own figures, the ones its uniqueness delta was
 * computed from; without one (or where the row omits a figure), on the VIP card's ownership remaining
 * and the contest's field figure. `max` is the largest figure, the bars' full width.
 */
export function leverageRows(model: LiveModel) {
  const field = model.fieldOwnershipRemaining?.pct ?? null;
  const rows: LeverageRow[] = model.vips.map((vip) => {
    const leverage =
      vip.leverage.availability === "available" ? vip.leverage.data : null;
    return {
      vip,
      own: leverage?.vipRemainingPct ?? vip.ownershipRemainingPct,
      field: leverage?.fieldRemainingPct ?? field,
      partial: leverage?.partial ?? false,
      uniquenessDeltaPct: leverage?.uniquenessDeltaPct ?? null,
    };
  });
  const max = Math.max(
    ...rows.flatMap((row) => [row.own ?? 0, row.field ?? 0]),
    1,
  );
  return { rows, field, max };
}

/** What the field figure averages over, by the producer's scope. */
const FIELD_CAPTIONS: Record<
  NonNullable<LiveFieldRemaining["scope"]>,
  string
> = {
  contest_field: "Contest field",
};

/** The field figure's caption; plain "Field" when the producer states no scope. */
export function fieldCaption(scope: LiveFieldRemaining["scope"]): string {
  return scope ? FIELD_CAPTIONS[scope] : "Field";
}
