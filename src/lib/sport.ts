/**
 * What a sport key says: the sport its slate is played under, and its readable name. A variant slate
 * ("nflshowdown", "nflearly", "nflafternoon") is its sport with a suffix.
 */
/** The suffixes of a sport's variant slates. */
const VARIANT = /(showdown|early|afternoon|weekend)$/i;
/** The variants whose keys don't read as words run together. */
const SUNDAY_SLATE = /(early|afternoon)$/i;

/** The sport a slate is played under: "nflshowdown" and "nflearly" are "nfl". */
export function baseSport(sport: string): string {
  return sport.trim().toLowerCase().replace(VARIANT, "");
}

const capitalised = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

/** "NFLPrimetime" is "NFL Primetime": a key's own capitals mark its words. */
const spaced = (key: string) =>
  key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2");

/** "NFLSHOWDOWN" and "NFLShowdown" both read "NFL Showdown", "nflearly" "NFL Early" and "golf" "Golf". */
export function sportName(sport: string): string {
  const key = sport.trim();
  const variant = VARIANT.exec(key);
  const head = variant ? key.slice(0, variant.index).trim() : key;
  // Only a key that is all lower case has no capitals of its own to keep.
  const cased = head === head.toLowerCase() ? head.toUpperCase() : spaced(head);
  const base = head.toLowerCase() === "golf" ? "Golf" : cased;
  return variant ? `${base} ${capitalised(variant[0])}` : base;
}

/**
 * For the places that show a sport's key as it is: "nflearly" and "nflafternoon" don't read as words
 * run together, so they show their names. Every other key shows as given.
 */
export function sportKeyLabel(key: string): string {
  return SUNDAY_SLATE.test(key) ? sportName(key) : key;
}
