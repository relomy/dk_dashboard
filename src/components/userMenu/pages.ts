import {
  Activity,
  History,
  SlidersHorizontal,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AuthRole } from "../../lib/types";

export interface MenuPage {
  to: string;
  label: string;
  Icon: LucideIcon;
}

const SETTINGS: MenuPage = {
  to: "/settings",
  label: "Settings",
  Icon: SlidersHorizontal,
};

/**
 * The pages under Contests, in menu order. Only the Owner is offered more than Settings; this tidies
 * the menu and is not an access rule.
 */
export function menuPages(role: AuthRole): MenuPage[] {
  if (role !== "owner") return [SETTINGS];
  return [
    SETTINGS,
    { to: "/history", label: "History", Icon: History },
    { to: "/health", label: "Health", Icon: Activity },
    { to: "/admin/users", label: "Admin", Icon: Users },
  ];
}
