import type { AuthRole } from "./types";

export const roleLabel: Record<AuthRole, string> = {
  owner: "Owner",
  friend: "Friend",
};

/** The two letters on a user's disc. */
export function userInitials(username: string | undefined): string {
  return (username ?? "?").slice(0, 2).toUpperCase();
}
