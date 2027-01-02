import { screen } from "@testing-library/react";
import { contest, json } from "./myContestsTestKit";
import { sportsSnapshot, stubApi } from "./appShellTestKit";

/** A results file with the signed-in user ("dana") in `cashed` paid places of `of` contests. */
export function record(cashed: number, of: number) {
  return {
    schema_version: 1,
    contests: Array.from({ length: of }, (_, index) =>
      contest(
        `c${index}`,
        "NFL",
        `Contest ${index}`,
        "2026-10-01T17:00:00Z",
        [
          {
            name: "dana",
            rank: index < cashed ? 1 : 9,
            points: 100,
            payout_cents: index < cashed ? 900 : 0,
          },
        ],
        5,
      ),
    ),
  };
}

/** Stubs the session, the username and `/api/results` (`results` null is a file not published yet). */
export function stubMenu(
  role: "owner" | "friend",
  options: {
    results?: unknown;
    resultsResponse?: () => Promise<Response>;
    latestResponse?: () => Promise<Response>;
    snapshot?: unknown;
  } = {},
) {
  const results = options.results ?? null;
  stubApi(role, options.snapshot ?? sportsSnapshot, (url) => {
    if (url.includes("/api/account/draftkings-username")) {
      return Promise.resolve(
        json({
          draftkings_username: null,
          login_username: "dana",
          effective_username: "dana",
        }),
      );
    }
    if (url.includes("/api/latest")) return options.latestResponse?.();
    if (!url.includes("/api/results")) return undefined;
    if (options.resultsResponse) return options.resultsResponse();
    return Promise.resolve(
      results === null
        ? json({ error: { code: "results_not_found", message: "none" } }, 404)
        : json(results),
    );
  });
}

export const userButton = () =>
  screen.findByRole("button", { name: /user menu/i });
