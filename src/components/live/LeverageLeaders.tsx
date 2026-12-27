import { useId } from "react";
import { DASH } from "../../lib/format";
import { formatFigure, wholePct } from "../../lib/leveragePhone";
import type { LiveModel } from "../../lib/liveModel";
import { VipAvatar } from "./atoms";

const HEAD = "h-[30px] p-0 text-xs font-normal text-muted-foreground";

/** The entries with the most still to come, VIPs among them marked with their avatar. */
export function LeverageLeaders({ model }: { model: LiveModel }) {
  const id = useId();
  const leaders = model.ownershipLeaders;
  if (leaders.availability === "unavailable") return null;
  return (
    <section aria-labelledby={id} className="pb-1.5">
      <div className="px-4 pt-[22px] pb-1.5 md:px-7">
        <h2
          id={id}
          className="text-[17px] leading-[22px] font-[650] tracking-[-0.015em]"
        >
          Most ownership left
        </h2>
        <p className="mt-0.5 text-[13px] leading-[18px] text-muted-foreground">
          Entries with the most still to come
        </p>
      </div>
      {leaders.data.entries.length === 0 ? (
        <p className="px-4 pt-1.5 text-sm text-muted-foreground md:px-7">
          No ownership leaders yet.
        </p>
      ) : (
        <div className="px-4 md:px-7">
          <table className="w-full table-fixed text-sm tabular-nums">
            <thead>
              <tr>
                <th scope="col" className={`${HEAD} w-11 text-left`}>
                  <span aria-hidden="true">#</span>
                  <span className="sr-only">Rank</span>
                </th>
                <th scope="col" className={`${HEAD} text-left`}>
                  entry
                </th>
                <th scope="col" className={`${HEAD} w-14 text-right`}>
                  PMR
                </th>
                <th scope="col" className={`${HEAD} w-[66px] text-right`}>
                  own left
                </th>
              </tr>
            </thead>
            <tbody>
              {leaders.data.entries.map((entry) => {
                const vip = model.vips.findIndex(
                  (row) => row.key === entry.key || row.name === entry.name,
                );
                return (
                  <tr key={entry.key} className="h-11 [&>td]:border-t">
                    <td className="border-t-0! p-0 text-muted-foreground">
                      {entry.rank?.toLocaleString("en-US") ?? DASH}
                    </td>
                    <td className="p-0 font-[550]">
                      <span className="flex items-center gap-2">
                        {vip < 0 ? null : (
                          <>
                            <VipAvatar
                              name={model.vips[vip].name}
                              index={vip}
                              className="size-5 rounded-full text-[8px]"
                            />
                            <span className="sr-only">VIP </span>
                          </>
                        )}
                        <span className="truncate">{entry.name ?? DASH}</span>
                      </span>
                    </td>
                    <td className="p-0 text-right text-muted-foreground">
                      {entry.pmr === null ? DASH : formatFigure(entry.pmr)}
                    </td>
                    <td className="p-0 text-right font-semibold">
                      {entry.ownershipRemainingPct === null
                        ? DASH
                        : wholePct(entry.ownershipRemainingPct)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
