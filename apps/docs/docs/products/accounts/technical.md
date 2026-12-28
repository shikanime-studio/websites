---
sidebar_position: 2
sidebar_label: Technical
---

# Accounts: technical

The code is in
[`apps/accounts`](https://github.com/shikanime-studio/websites/tree/main/apps/accounts).

## Stack

| Layer     | Choice                                                           |
| --------- | ---------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind    |
| Sign-in   | better-auth: Google, One Tap, JWT, `@better-auth/oauth-provider` |
| API       | better-auth at `/api/auth`, Effect RPC at `/rpc`                 |
| Data      | D1 through Drizzle                                               |

## Commands

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:3101
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

In development only, an account can be made with an email and a password. The
browser tests use that. `pnpm test:e2e` writes a `.dev.vars` with a random
secret when there is none.

## Settings

| Name                           | Where                | Purpose                 |
| ------------------------------ | -------------------- | ----------------------- |
| `BETTER_AUTH_SECRET`           | secret / `.dev.vars` | signs the sessions      |
| `GOOGLE_CLIENT_SECRET`         | secret / `.dev.vars` | signing in with Google  |
| `VITE_PUBLIC_GOOGLE_CLIENT_ID` | build, optional      | another Google client   |
| `VITE_SITE`                    | build, optional      | the address of the site |

## Roles

Better Auth's `admin` plugin keeps one role for each person. What each may do is
in `src/lib/roles.ts`.

| Role        | May                                                               |
| ----------- | ----------------------------------------------------------------- |
| `user`      | nothing more than their own account. Everyone starts here         |
| `developer` | register apps, and give a new secret to or switch off their own   |
| `admin`     | the same for the studio's apps, switch off any app, give roles    |

Admins give roles under "People". That page is closed until there is an admin,
so the first one is made with a script, after signing in once:

```sh
node scripts/give-role.mjs --email someone@example.com --role admin --local
```

Without `--local` it changes the live database.

## Register an app

An app can't register itself. A developer or an admin adds one under "Apps", and
gets its secret there, once. An app that uses another one still needs the
script, which adds an app or gives it a new secret:

```sh
node scripts/register-client.mjs --id reiya --name Reiya \
  --redirect http://localhost:3103/api/auth/callback/accounts \
  --out /tmp/reiya-client.json --local
```

- Without `--local` it changes the live database.
- `--redirect` can be repeated, and replaces the whole list. Give every address
  the app has.
- The secret is written to `--out` once, and only its hash is stored. Put it in
  the app's `ACCOUNTS_CLIENT_SECRET`. Keep the file out of the repository.
- Running it again with `--out` changes the app's secret. The app can't sign
  anyone in until it has the new one. Without `--out` it keeps its secret, and
  only its addresses and permissions change.
- `--uses transfert` lets people allow the app to use Transfert in their name.
  It needs a second `--redirect`, to `/api/auth/callback/accounts-transfert`.
  Without it, the permission is taken away.

| App       | Client      | Callback                      |
| --------- | ----------- | ----------------------------- |
| Fade      | `fade`      | `/api/studio/callback`        |
| Reiya     | `reiya`     | `/api/auth/callback/accounts` |
| Sorties   | `sorties`   | `/api/auth/callback/accounts` |
| Transfert | `transfert` | `/api/auth/callback/accounts` |

Sorties also uses Transfert.

## Where things are

| Path                          | What it holds                                       |
| ----------------------------- | --------------------------------------------------- |
| `src/lib/auth.ts`             | better-auth and its plugins                         |
| `src/routes/consent.tsx`      | the question whether an app may use the account     |
| `src/routes/one-tap.tsx`      | the prompt that apps show over their page           |
| `src/routes/settings/`        | the account, for who is signed in                   |
| `src/routes/preferences.tsx`  | the settings that every app has                     |
| `src/rpc/`                    | who is signed in, and the apps with access          |
| `src/lib/roles.ts`            | the roles, and what each may do                     |
| `src/lib/scopes.ts`           | what each permission means, in words                |
| `src/lib/apps.ts`             | the apps listed on the pages                        |
| `src/lib/draft.ts`            | a name typed and not saved, for one tab             |
| `src/i18n/messages.ts`        | the texts in English, French and Japanese           |
| `src/schema.ts`               | the tables                                          |

## Traps

- On `localhost` every port shares its cookies, so in development the apps name
  theirs after their port.
- `pnpm test:e2e` also starts Transfert on port 5173, and gives it a new secret
  in the local database.
- The browser tests never reach Google: they take `test` from
  `tests/e2e/without-google.ts`. A new spec does the same.
- What Better Auth says comes from its `i18n` plugin, in the language of the
  reader. Its page for failed sign-ins is only in English, so `/sign-in-failed`
  takes its place. Both are set up in `packages/app`.
- Better Auth's own calls check the role in `clientPrivileges`, and the calls in
  `src/rpc/` check it again. A new right goes in `src/lib/roles.ts` for both.
- Apps of the studio have `reference_id` `studio`, those of a developer have
  their `user_id`. Better Auth lets only the owner give a new secret.
- The issuer must end in `/api/auth`, or the discovery document is not found.
- The consent page sends its own query string back unchanged: the provider
  signed it.

## Deploy

Merging to `main` deploys it. Apply a new migration first:
`pnpm db:migrate:remote`.
