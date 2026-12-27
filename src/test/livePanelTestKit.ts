import { screen, within } from "@testing-library/react";

/** The tinted panel leading a VIP or a Train. */
export function position() {
  return screen.getByRole("region", { name: "Position" });
}

/** The panel's first line of words. */
export function status() {
  return within(position()).getAllByRole("paragraph")[0];
}
