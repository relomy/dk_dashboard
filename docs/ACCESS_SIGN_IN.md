# Access sign-in

Signing in with an emailed code, through Cloudflare Access. It is off until the settings below exist. Why it works this
way: [ADR-0009](adr/0009-cloudflare-access-proves-who-is-signing-in-the-dashboard-keeps-the-session.md).

Never put a real email, team name or audience tag in this repository, an issue or a PR.

## Turn it on

Password sign-in keeps working throughout.

### 1. Add the email column, before deploying the code

```bash
npx wrangler login
npm run auth:migrate:remote
```

Migration `0004` only adds an empty column, so the version already running is unaffected. If the code is deployed first,
sign-in still works but the Admin users page fails until the migration is applied.

### 2. Deploy

Merge and wait for the Pages deployment. The sign-in page looks the same as before.

### 3. Enter everyone's email

On **Admin users**, select **Edit** for each User, starting with yourself, and enter the email they will sign in with and
their DraftKings username.

Add new people after step 6. Until then, adding someone still creates a temporary password.

### 4. Set up the Access application

In Cloudflare, under **Zero Trust** > **Access controls** > **Applications**, there must be one self-hosted application
for the production address with the path `api/auth/access`. Its path must never be empty: that would put the whole site
behind Access.

- **Policies:** attach one reusable Allow policy holding the Access list, and remove any other policy. A reusable policy
  can serve several applications, so a list can be shared. Create one under **Access controls** > **Policies** >
  **Add a policy**, with an **Emails** rule.
- **Login methods:** turn off accepting every identity provider and select only **One-time PIN**. If it isn't offered,
  add it under **Integrations** > **Identity providers**.

### 5. Add the settings

In **Workers & Pages**, open the project's **Settings** > **Variables and Secrets**, choose the **Production**
environment and add both as type **Secret**. Plain-text variables for this project are read from `wrangler.toml`. Don't
add them to Preview.

| Name                 | Value                                                                                        |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `ACCESS_TEAM_DOMAIN` | `https://<team-name>.cloudflareaccess.com`, lowercase, with `https://` and no trailing slash |
| `ACCESS_AUD`         | The application's **Application Audience (AUD) Tag**, under its **Additional settings**      |

### 6. Redeploy and check

New settings apply only to new deployments: under **Deployments**, retry the latest production deployment. Then, in a
private window:

1. The sign-in page shows **Email me a code**, with the password form below it. If it doesn't, one of the two settings is
   missing or mistyped.
2. Sign in with a code. You land on the dashboard as yourself.
3. In another private window, sign in with your password. It still works.

Ask each person to sign in with a code once. **Last login** on Admin users does not show which way they used; the audit
log does: an Access sign-in is a `login_success` event whose metadata has `"method":"access"`.

## Turn it off

1. Delete `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` from the project's Production settings.
2. Retry the latest production deployment.

The sign-in page is back to the password form alone. Open sessions continue. Anyone who only ever used codes has no
password: select **Reset password** for them on Admin users.

Leave the Access application and the database column in place. They do nothing while the settings are absent.

## Add or remove someone

- **Add:** put their email on the Access list, then create them on Admin users with the same email.
- **Remove:** select **Deactivate** on Admin users, which ends their sessions at once, then take their email off the
  Access list. Taking them off the list alone leaves an open session running.

## When it goes wrong

| What they see                        | Meaning                                                                                                                                                                                                     |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No code arrives                      | The email isn't on the Access list. Cloudflare doesn't say so on screen.                                                                                                                                    |
| "That email isn't set up"            | No active User has that email.                                                                                                                                                                              |
| "We couldn't confirm your sign-in"   | The token was refused. The Functions log says why: `ACCESS_DENIED`.                                                                                                                                         |
| "Sign-in by email is unavailable"    | Cloudflare's signing keys or the database couldn't be read (is migration `0004` applied?), or `SESSION_PEPPER` is missing. The Functions log says which: `ACCESS_KEYS_UNAVAILABLE` or `ACCESS_UNAVAILABLE`. |
| "Sign-in by email isn't switched on" | A setting is missing or malformed.                                                                                                                                                                          |

Someone who used the wrong email keeps being signed in to Access with it. They can clear that at
`https://<team-name>.cloudflareaccess.com/cdn-cgi/access/logout`, which signs them out of every Access site.

## Local development

`vite` alone serves no Functions. To run the real sign-in locally:

1. Put this in `.dev.vars`, which git ignores:

   ```txt
   SESSION_PEPPER=local-only
   ACCESS_DEV_EMAIL=owner@example.com
   ```

2. Run `npm run auth:migrate:local`, then `npm run auth:bootstrap-owner -- --username owner`.
3. Run `npm run build`, then `npx wrangler pages dev`, and open the `http://localhost` address it prints.
4. Sign in with the temporary password, give your User the email `owner@example.com` on Admin users, and sign out.
   **Email me a code** now signs you in without Cloudflare.

`ACCESS_DEV_EMAIL` works only on `http://localhost` or `http://127.0.0.1`, and only while neither Access setting exists.
