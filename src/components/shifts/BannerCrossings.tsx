import { cn } from "@/lib/utils";
import type { LiveModel } from "../../lib/liveModel";
import type { CrossingItem } from "../../lib/shifts";
import { VipAvatar } from "../live/atoms";
import { sidesOf } from "./bannerText";

/** Names fit on the row up to this many; past it, avatars and a count. */
const NAMED = 2;
const AVATARS = 4;

/** Up for a VIP who ended in cashing, down for one who ended out. */
function Side({ cashing }: { cashing: boolean }) {
  return (
    <svg
      aria-hidden="true"
      data-testid={cashing ? "crossed-in" : "crossed-out"}
      viewBox="0 0 11 10"
      className={cn(
        "h-2 w-[9px] shrink-0 fill-current",
        cashing ? "text-cashing" : "rotate-180 text-non-cashing",
      )}
    >
      <path d="M5.5 0 11 10H0z" />
    </svg>
  );
}

/** Who crossed the cash line, on one line. Long names truncate before `in` or `out` does. */
export function BannerCrossings({
  model,
  crossings,
  username,
}: {
  model: LiveModel;
  crossings: CrossingItem[];
  username: string | undefined;
}) {
  const vips = sidesOf(model, crossings, username);
  if (vips.length <= NAMED)
    return (
      <span className="flex min-w-0 flex-1 items-center gap-4">
        {vips.map(({ key, name, cashing }) => (
          <span key={key} className="flex min-w-0 items-center gap-1.5">
            <Side cashing={cashing} />
            <b className="truncate font-semibold">{name}</b>{" "}
            <span className="shrink-0">{cashing ? "in" : "out"}</span>{" "}
          </span>
        ))}
      </span>
    );
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <span className="flex shrink-0 gap-1">
        {vips.slice(0, AVATARS).map(({ key, lineupName, index, cashing }) => (
          <span key={key} className="flex flex-col items-center gap-0.5">
            <VipAvatar
              name={lineupName}
              index={index}
              className="size-[22px] rounded-full text-[9px]"
            />
            <Side cashing={cashing} />
          </span>
        ))}
      </span>
      <span className="truncate">
        <b className="font-semibold">{`${vips.length} crossed`}</b> the cash
        line
      </span>
    </span>
  );
}
