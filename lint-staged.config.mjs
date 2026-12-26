// A function entry returns complete commands, so lint-staged appends no staged file list: the
// project-wide typechecks run once per commit, after the fixers in the same sequence so they never
// read a file a fixer is still writing. Do not move them under their own glob key; lint-staged runs
// separate keys concurrently.
export default {
  "*.md": "oxfmt --no-error-on-unmatched-pattern",
  "*.{ts,tsx}": [
    "oxfmt --no-error-on-unmatched-pattern",
    "oxlint --fix --deny-warnings --no-error-on-unmatched-pattern",
    "eslint --fix",
    // Same commands as `npm run build` (typecheck half) and `npm run check:functions`.
    () => ["tsc -b --noEmit", "tsc -p tsconfig.functions.json --noEmit"],
  ],
};
