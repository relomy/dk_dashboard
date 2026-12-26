# Dark stays the default, and users may select another dark theme from Settings

## Context

[ADR-0003](0003-adopt-tailwind-and-shadcn-ui-with-a-dark-first-design-system.md) adopted dark as the default theme. The
design system's comment in `src/tailwind.css` went further and called dark "the only theme", which the ADR does not say.
The app is read on phones during evening games, and a user may prefer a different dark palette (such as Catppuccin
Mocha) without the top bar, where mobile space is scarce, carrying a control for it.

## Decision

Dark stays the default theme. A user may select an alternate theme on the Settings page; the choice is stored in the
browser and applies before first paint.

- **Dark-compatible only.** An alternate theme is another dark palette. The `dark` class stays on `<html>` for every
  theme, because the `ui` primitives use `dark:` variants. A theme is a token block scoped under it
  (`.dark[data-theme="..."]`) that defines every token the default block defines.
- **One registry.** Themes are listed once in a typed registry; the Settings control and the code that applies a theme both
  read it. Adding a theme is one registry entry plus one token block, with no component change.
- **Meaning colors keep their meanings.** A theme maps cashing, non-cashing, cash line, the two panel tints, data
  Status, value tiers, VIP identity and game status onto its own palette; the rules in `src/tailwind.css` about never
  using them decoratively still hold.
- **No light theme.** This ADR does not add a light palette. That would be a separate decision.

## Consequences

Dark remains what a new or unrecognised stored choice resolves to. A new theme must define the full token set and keep
the meaning colors distinguishable from each other. The "dark is the only theme" comment in `src/tailwind.css` is
corrected by the change that adds the first alternate theme.
