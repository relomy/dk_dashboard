/**
 * What a sport key says: the sport its slate is played under, and its readable name. A variant slate
 * ("nflshowdown", "nflearly", "nflafternoon") is its sport with a suffix.
 */
const VARIANT = /(showdown|early|afternoon|weekend)$/i;

/** The sport a slate is played under: "nflshowdown" and "nflearly" are "nfl". */
export function baseSport(sport: string): string {
  return sport.trim().toLowerCase().replace(VARIANT, "");
}

const capitalised = (word: string) =>
  word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

/** "NFLSHOWDOWN" and "NFLShowdown" both read "NFL Showdown", "nflearly" "NFL Early" and "golf" "Golf". */
export function sportName(sport: string): string {
  const key = sport.trim();
  const variant = VARIANT.exec(key);
  const head = variant ? key.slice(0, variant.index).trim() : key;
  const base = head.toLowerCase() === "golf" ? "Golf" : head.toUpperCase();
  return variant ? `${base} ${capitalised(variant[0])}` : base;
}

/**
 * For the places that show a sport's key as it is: "nflearly" and "nflafternoon" don't read as words
 * run together, so they show their names. Every other key shows as given.
 */
export function shownKey(key: string): string {
  return /(early|afternoon)$/i.test(key) ? sportName(key) : key;
}
