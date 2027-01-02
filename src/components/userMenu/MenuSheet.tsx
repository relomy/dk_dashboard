import {
  useRef,
  type ComponentProps,
  type MouseEvent,
  type ReactElement,
  type Ref,
} from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { useCashedRecord } from "../../hooks/useCashedRecord";
import { useHistorySheet } from "../../hooks/useHistorySheet";
import { roleLabel, userInitials } from "../../lib/userIdentity";
import type { AuthUser } from "../../lib/types";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../ui/sheet";
import { DataAge } from "./DataAge";
import { menuPages, type MenuPage } from "./pages";

const TILE = "flex rounded-xl p-3 text-[15px] leading-[1.35]";
const FILL = "bg-foreground/[0.06] active:bg-secondary";
const NOTE = "block text-xs text-muted-foreground";
const ICON = "size-5 shrink-0 text-muted-foreground";

type Follow = (event: MouseEvent, to: string) => void;

/** The largest tile: tinted, with the record, once the user has cashed at least once. */
function ContestsTile({
  follow,
  ref,
}: {
  follow: Follow;
  ref: Ref<HTMLAnchorElement>;
}) {
  const record = useCashedRecord();
  const tinted = record !== null && record.cashed > 0;
  return (
    <Link
      ref={ref}
      to="/contests"
      replace
      onClick={(event) => follow(event, "/contests")}
      className={cn(
        TILE,
        "col-span-full min-h-[76px] items-center gap-3",
        tinted ? "bg-panel-cashing active:brightness-125" : FILL,
      )}
    >
      <Trophy aria-hidden="true" className={ICON} />
      <span className="min-w-0 flex-1">
        <b className="block">Contests</b>
        <span className={cn(NOTE, tinted && "text-panel-dim-cashing")}>
          {record ? "Cashed, last 30 days" : "Running, upcoming and past"}
        </span>
      </span>
      {record ? (
        <span
          className={cn(
            "shrink-0 text-[26px] font-bold tracking-[-0.03em]",
            tinted && "text-cashing",
          )}
        >
          {record.cashed} of {record.known}
        </span>
      ) : (
        <ChevronRight aria-hidden="true" className={ICON} />
      )}
    </Link>
  );
}

function tileNote(page: MenuPage, owner: boolean) {
  if (page.to === "/health") return <DataAge />;
  if (page.to === "/history") return "Snapshots";
  if (page.to === "/admin/users") return "Users";
  return owner ? "Theme, account" : "Theme, DraftKings username";
}

/** The phone's user menu: a sheet of tiles that behaves like the sport sheet. */
export function MenuSheet({
  user,
  onSignOut,
  children,
}: {
  user: AuthUser;
  onSignOut: () => void;
  /** The button that opens it. */
  children: ReactElement<ComponentProps<"button">>;
}) {
  const [open, setOpen] = useHistorySheet("userMenu");
  const { pathname, search } = useLocation();
  const owner = user.role === "owner";
  const contests = useRef<HTMLAnchorElement>(null);

  // The page on screen: take the sheet's step off rather than add the page again.
  const follow: Follow = (event, to) => {
    if (to !== `${pathname}${search}`) return;
    event.preventDefault();
    setOpen(false);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent
        className="px-4"
        // Radix would skip the links and start on Sign out, where a second Enter signs out.
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          contests.current?.focus();
        }}
      >
        <SheetTitle className="sr-only">User menu</SheetTitle>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <ContestsTile ref={contests} follow={follow} />
          {menuPages(user.role).map((page) => (
            <Link
              key={page.to}
              to={page.to}
              replace
              onClick={(event) => follow(event, page.to)}
              className={cn(
                TILE,
                FILL,
                owner
                  ? "min-h-[76px] flex-col items-start"
                  : "col-span-full min-h-[60px] items-center gap-3",
              )}
            >
              <page.Icon
                aria-hidden="true"
                className={cn(ICON, owner && "mb-1.5")}
              />
              <span className="min-w-0">
                <span className="block">{page.label}</span>
                <span className={NOTE}>{tileNote(page, owner)}</span>
              </span>
            </Link>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-3 border-t pt-2">
          <span
            aria-hidden="true"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-sm font-bold text-secondary-foreground ring-1 ring-border"
          >
            {userInitials(user.username)}
          </span>
          <span className="min-w-0 flex-1 text-[15px] leading-tight font-semibold">
            <span className="block truncate">{user.username}</span>
            <span className="block text-xs font-normal text-muted-foreground">
              {roleLabel[user.role]}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
            className="min-h-11 px-1 text-[13px] text-muted-foreground"
          >
            Sign out
          </button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
