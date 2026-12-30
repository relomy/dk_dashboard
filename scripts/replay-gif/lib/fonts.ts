/**
 * Geist's subsets, a file each. The package holds them all and the command registers each under one
 * family name, so a name in any of these scripts draws the same whatever fonts the machine has.
 */
export const FONT_FILES = [
  "latin",
  "latin-ext",
  "cyrillic",
  "cyrillic-ext",
  "vietnamese",
].map((part) => `geist-${part}-wght-normal.woff2`);
