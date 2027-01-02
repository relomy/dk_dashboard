import type { ComponentProps, ReactElement } from "react";
import { ChevronRight, Trophy } from "lucide-react";
import { Link } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useCashedRecord } from "../../hooks/useCashedRecord";
import { roleLabel } from "../../lib/userIdentity";
import type { AuthUser } from "../../lib/types";
import { DataAge } from "./DataAge";
import { menuPages } from "./pages";

const ROW =
  "min-h-11 cursor-pointer gap-3 rounded-none px-3.5 py-2 text-[15px] leading-[1.35] [--focus-offset:-2px]";
const NOTE = "block text-xs text-muted-foreground";
const ICON = "size-5! text-muted-foreground";
const RULE = "mx-0";

/** The first row: tinted, with the record, once the user has cashed at least once. */
function ContestsRow() {
  const record = useCashedRecord();
  const tinted = record !== null && record.cashed > 0;
  return (
    <DropdownMenuItem
      asChild
      className={cn(
        ROW,
        // The menu clips to its rounded corners, so the focus outline must follow them.
        "rounded-t-xl",
        tinted
          ? "bg-panel-cashing focus:bg-panel-cashing focus:brightness-125"
          : "bg-foreground/[0.06]",
      )}
    >
      <Link to="/contests" aria-label="Contests">
        <Trophy aria-hidden="true" className={ICON} />
        <span className="min-w-0 flex-1">
          <b className="block text-base">Contests</b>
          {record ? (
            <span
              className={cn(
                "block text-xs",
                tinted ? "text-cashing!" : "text-foreground",
              )}
            >
              Cashed {record.cashed} of {record.known}, last 30 days
            </span>
          ) : (
            <span className={NOTE}>Running, upcoming and past</span>
          )}
        </span>
        <ChevronRight aria-hidden="true" className={ICON} />
      </Link>
    </DropdownMenuItem>
  );
}

/** The desktop's user menu: Contests, the other pages, then who is signed in. */
export function MenuDropdown({
  user,
  onSignOut,
  children,
}: {
  user: AuthUser;
  onSignOut: () => void;
  /** The button that opens it. */
  children: ReactElement<ComponentProps<"button">>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[280px] rounded-xl p-0 motion-reduce:animate-none! motion-reduce:transition-none"
      >
        <ContestsRow />
        <DropdownMenuSeparator className={RULE} />
        {menuPages(user.role).map((page) => (
          <DropdownMenuItem key={page.to} asChild className={ROW}>
            <Link to={page.to}>
              <page.Icon aria-hidden="true" className={ICON} />
              <span className="min-w-0 flex-1">
                <span className="block">{page.label}</span>
                {page.to === "/health" ? (
                  <span className={NOTE}>
                    <DataAge updated />
                  </span>
                ) : null}
              </span>
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator className={RULE} />
        <div className="flex min-h-12 items-center gap-3 pr-1.5 pl-3.5 leading-[1.35]">
          <span className="min-w-0 flex-1 text-[15px]">
            <span className="block truncate">{user.username}</span>
            <span className={NOTE}>{roleLabel[user.role]}</span>
          </span>
          <DropdownMenuItem
            onSelect={onSignOut}
            className="min-h-11 cursor-pointer px-2 text-[13px] text-muted-foreground"
          >
            Sign out
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
