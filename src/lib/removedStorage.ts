/** `localStorage` keys of features the app no longer has: the local VIP profiles, removed in #413. */
const REMOVED_KEYS = [
  "dk_dashboard_profiles",
  "dk_dashboard_active_profile_id",
];

export function clearRemovedStorage(): void {
  try {
    for (const key of REMOVED_KEYS) globalThis.localStorage?.removeItem(key);
  } catch {
    // Storage can be blocked (private windows, site data off); then there is nothing to clear.
  }
}
