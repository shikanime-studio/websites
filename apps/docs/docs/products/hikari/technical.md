---
sidebar_position: 2
sidebar_label: Technical
---

# Hikari: technical

The code is in
[`apps/hikari`](https://github.com/shikanime-studio/websites/tree/main/apps/hikari).
The stack is that of [Sorties](../sorties/technical), without Google Calendar.

## Commands

```sh
pnpm db:migrate              # the local database
pnpm dev --port 3102
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
```

`pnpm dev` reads the real flags and needs a Cloudflare login.

## Settings

| Name                     | Where                | Purpose                                    |
| ------------------------ | -------------------- | ------------------------------------------ |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                         |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `hikari` client of the Accounts Center |
| `GOOGLE_CLIENT_SECRET`   | secret / `.dev.vars` | signing in with Google                     |
| `GOOGLE_MAPS_API_KEY`    | secret, optional     | finding places. OpenStreetMap without it   |
| `VITE_SITE`              | build, optional      | the address of the site                    |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center         |

## Deploy

Merging to `main` deploys it. New migrations belong in `apps/sorties`, which
uses the same database.
