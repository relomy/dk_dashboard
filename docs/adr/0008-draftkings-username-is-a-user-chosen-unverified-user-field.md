# The DraftKings username is a user-chosen, unverified user field

## Context

The "My contests" page (#66) finds a user's entries by their DraftKings username. The dashboard login name can
differ from it, so each User needs somewhere to keep their DraftKings name.

## Decision

The name lives on the User, as a nullable `draftkings_username` column on `users`. Null means "use the login name".

- **Chosen by the user, not verified.** The user types it in Settings. The dashboard does not check it against
  DraftKings, and two users may hold the same name.
- **It grants no access.** It only picks which rows of the public standings to show, and which VIP lineup the home page
  opens on and Shifts calls "You". Reading data still depends on the session; the name is never an authorization input.
- **Own name only, except for the Owner.** `GET` and `POST /api/account/draftkings-username` act on the signed-in User,
  never on another User. The Owner can also set anyone's name on the Admin users page, so a new User starts with it
  filled in (ADR-0009); the User can still change it. The URL says "account" because issue #300 fixed it; the glossary term is User.
- **Kept out of sign-in.** The column is not read by the session lookup or `/api/auth/me`, so code deployed before the
  migration is applied breaks only this endpoint and the Admin users page, not sign-in.
- **Shape.** The value is trimmed, keeps its capitals, and is at most 64 characters. An empty value clears it.

## Consequences

Someone can enter another player's DraftKings name and see that player's public standings rows; those rows are already
public, so nothing is exposed. Features that need a verified identity need a separate decision.
