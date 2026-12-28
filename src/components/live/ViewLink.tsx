import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";

const VARIANT = {
  /**
   * A row in the tablet and desktop rail. It reaches the rail's right edge, so the selected one (tinted
   * by its caller) joins the panel; the focus ring is drawn inwards.
   */
  rail: {
    base: "flex min-h-[52px] shrink-0 items-center gap-2.5 rounded-l-xl py-1.5 pr-3.5 pl-3 text-left [--focus-offset:-2px]",
    active: "",
    idle: "hover:bg-card",
  },
  /** A pill in the phone's chip row. */
  chip: {
    base: "flex shrink-0 items-center gap-1.5 rounded-full border py-1 text-xs",
    active: "border-ring bg-accent text-foreground",
    idle: "text-muted-foreground",
  },
} as const;

/**
 * A link to a Live view or focus (a rail row or a phone chip), marked as the current page
 * when it is the one showing.
 */
function ViewLink({
  search,
  active,
  variant,
  className,
  children,
}: {
  /** The `search` the link goes to. */
  search: string;
  active: boolean;
  variant: keyof typeof VARIANT;
  className?: string;
  children: ReactNode;
}) {
  const style = VARIANT[variant];
  // A view switch stays on the page, so it keeps what the page was opened with.
  const state: unknown = useLocation().state;
  return (
    <Link
      to={{ search }}
      state={state}
      aria-current={active ? "page" : undefined}
      className={cn(style.base, active ? style.active : style.idle, className)}
    >
      {children}
    </Link>
  );
}

export default ViewLink;
