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
  /** The line under the label on a phone's tile. */
  note?: string;
  /** Both menus show the data's age under the label. */
  showsDataAge?: boolean;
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
  if (role !== "owner")
    return [{ ...SETTINGS, note: "Theme, DraftKings username" }];
  return [
    { ...SETTINGS, note: "Theme, username" },
    { to: "/history", label: "History", Icon: History, note: "Snapshots" },
    { to: "/health", label: "Health", Icon: Activity, showsDataAge: true },
    { to: "/admin/users", label: "Admin", Icon: Users, note: "Users" },
  ];
}
