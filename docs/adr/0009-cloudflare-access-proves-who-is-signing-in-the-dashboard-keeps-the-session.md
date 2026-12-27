# Cloudflare Access proves who is signing in; the dashboard keeps the session

## Context

A Friend's first visit meant receiving a username and a temporary password from the Owner and then choosing a new
password. The Owner already runs Cloudflare Access, which emails a one-time code to people on a list, for another
dashboard with nearly the same people.

## Decision

Access guards one path, `/api/auth/access`. The server checks Access's signed token there, finds the User by email and
starts the dashboard's own 14-day sliding session. Everything after that works as it did.

- **One path, not the whole site.** Access answers a background request whose sign-in has lapsed with a redirect, which
  would break Live's polling. Guarding only the sign-in step keeps Access away from every other request, and lets
  password and Access sign-in run side by side during the switch.
- **Access says who; the User says what.** Role and DraftKings username come from the User, never from the token.
- **Matched on the email, lowercased.** The token's `sub` changes when someone is removed from Access and added again.
- **No automatic Users.** An email on the Access list with no User, or with a deactivated one, is refused. The Owner
  adds each person first. `username` stays, because "My contests" falls back to it (ADR-0008).
- **Emailed codes only.** No Google or other identity provider.
- **Off unless configured.** It needs both `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. With either missing or malformed the
  path refuses everyone and the sign-in page shows only the password form.
- **The token is always verified.** Signature, issuer, audience and expiry are checked in the Function, so an address
  that Access does not guard, such as a single deployment's URL, cannot be used to sign in.
- **A local stand-in.** `ACCESS_DEV_EMAIL` replaces Access only on `http://localhost` or `http://127.0.0.1`, and only when
  neither Access setting exists.

## Consequences

- Removing someone from the Access list stops new sign-ins but does not end an open session. Deactivating the User does
  both, at once.
- Signing out ends the dashboard session only. Signing in again may not ask for a code while the Access sign-in lasts.
- Replacing or clearing a User's email ends their open sessions, so whoever held the old address is out.
- `users.email` holds personal data. Only the Owner's user list returns it, and audit events and logs never include it.
- The first Access sign-in retires a temporary password that was never replaced, so nobody who uses codes is asked to
  choose a password. A password someone chose keeps working.
- Password sign-in is removed in a later change, once everyone has signed in with a code. That change must also give a
  locked-out Owner a way back in, because `auth:reset-owner-password` goes with it.

Steps for turning it on and off: [`docs/ACCESS_SIGN_IN.md`](../ACCESS_SIGN_IN.md).
