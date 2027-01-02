/** `localStorage` keys of features the app no longer has: the local VIP profiles, removed in #413. */
const REMOVED_KEYS = [
  "dk_dashboard_profiles",
  "dk_dashboard_active_profile_id",
];

export function clearRemovedStorage(
  storage?: Pick<Storage, "removeItem">,
): void {
  try {
    // Read inside the `try`: reaching for the real storage can itself throw.
    const target = storage ?? globalThis.localStorage;
    for (const key of REMOVED_KEYS) target?.removeItem(key);
  } catch {
    // Storage can be blocked (private windows, site data off); then there is nothing to clear.
  }
}
