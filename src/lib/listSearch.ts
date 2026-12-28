/** The Contests page's view, carried on the pages it opens so they can lead back to it. */
const LIST_KEYS = ["sport", "mine", "weeks"];

/** The query of the Contests view in `params`: "?sport=nfl", or "" for the plain list. */
export function listSearch(params: URLSearchParams): string {
  const kept = new URLSearchParams(
    [...params].filter(([key]) => LIST_KEYS.includes(key)),
  ).toString();
  return kept ? `?${kept}` : "";
}
