---
sidebar_position: 4
sidebar_label: Develop
---

# Develop Sorties

Run Sorties on your computer, change it, and deploy it. The code is in
[`apps/sorties`](https://github.com/shikanime-studio/websites/tree/main/apps/sorties).

## Before you begin

- [Set up your computer](../../contributing/get-started.md).
- Log in to Cloudflare with `pnpm exec wrangler login`: outside the tests, `pnpm
  dev` reads the real flags.
- To sign in, run [Accounts](../accounts/develop.md) on port 3101, and
  [register a client](../accounts/guides/register-an-app.md) named `sorties`.

## Run it

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:3107
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

The browser tests need no account and no network. `scripts/start-studio.mjs`
starts Accounts and Transfert beside Sorties for them, and gives both apps new
secrets in the local database. `SORTIES_OFFLINE=true` leaves
out the flags, and `tests/e2e/google.ts` stands in for Google. In development
only, `/api/auth/sign-up/email` makes an account with a password.

## Settings

| Name                     | Where                | Purpose                                     |
| ------------------------ | -------------------- | ------------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                          |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `sorties` client of the Accounts Center |
| `GOOGLE_CLIENT_SECRET`   | secret / `.dev.vars` | connecting a Google Calendar                |
| `GOOGLE_MAPS_API_KEY`    | secret, optional     | finding places. OpenStreetMap without it    |
| `VITE_SITE`              | build, optional      | the address of the site                     |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center          |
| `VITE_TRANSFERT_SITE`    | build, optional      | the address of Transfert                    |
| `VITE_REIYA_SITE`        | build, optional      | the address of Reiya                        |
| `VITE_GOOGLE_API`        | development only     | a stand-in for Google                       |

One flag: `place-pin`, a pin on the map that can be moved.

## Stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| API       | Effect RPC at `/rpc`, and plain routes for files              |
| Data      | D1 through Drizzle, R2 for the photos                         |
| Sign-in   | better-auth, with the Accounts Center                         |
| Calendar  | Google Calendar, linked to an account                         |
| Flags     | Cloudflare Flagship, through `@shikanime-studio/flags`        |

## Routes

### Pages

| Route             | What it is                                     |
| ----------------- | ---------------------------------------------- |
| `/`               | the landing page, or the question that makes a sortie and your list. The search is in `?q=`, the step in `?status=` |
| `/new`            | create one with every detail                   |
| `/sorties/$id`    | run one                                        |
| `/s/$token`       | the shared link                                |
| `/profile`        | edit your public page                          |
| `/$photographer`  | a public page                                  |

### API

| Route                                                  | What it does                          |
| ------------------------------------------------------ | ------------------------------------- |
| `/api/places`                                          | finds a place, or names a position    |
| `/api/sorties/$id/photos`, `/api/sorties/$id/photos/$photoId` | photos, for who takes part     |
| `/api/share/$token/photos/$photoId`                    | a photo, for who has the link         |
| `/api/deliveries/$delivery/$position`                  | a file on its way to Transfert        |
| `/api/share/$token/calendar`                           | the date as an `.ics` file            |
| `/api/share/$token/location`                           | positions that people share           |

Everything else is an RPC, listed in `src/rpc/contract.ts`.

## Source map

| Path                  | What it holds                                              |
| --------------------- | ---------------------------------------------------------- |
| `src/lib/sortie/sortie.ts`   | kinds, steps, and which step can follow which              |
| `src/lib/planner/planner.ts`  | finding a date. Pure: it reads no clock and no calendar    |
| `src/lib/planner/calendar.ts` | Google Calendar, as a service that tests replace           |
| `src/lib/planner/zone.ts`     | time on the clock of a place, and instants                 |
| `src/lib/sortie/sharing.ts`  | tokens, guests, calendar links, `.ics`                     |
| `src/lib/planner/plan.ts` | the planner's requests                                     |
| `src/lib/delivery/`   | the files of a sortie, and sending them with Transfert     |
| `src/rpc/handlers.ts` | the other requests                                         |
| `src/lib/convention/convention.ts` | what Reiya says of a convention, checked, and the sortie it starts |
| `src/lib/database.ts` | who takes part in a sortie, and as what                    |
| `src/lib/draft.ts`    | what was typed and not sent, for one tab                   |
| `src/hooks/useNewSortie.ts` | making a sortie, for the start page and `/new`       |
| `src/i18n/messages.ts` | the texts in English, French and Japanese                |

## Known pitfalls

- A Worker can't reach itself through its own address. On the server, loaders
  call the handlers directly (`src/rpc/client.ts`).
- A new page at the top level needs its name in `RESERVED_SLUGS`, or a
  photographer can take it as a handle.
- Drafts hold the addresses of guests. Keep them in `sessionStorage`, and clear
  them on signing out.
- D1 takes 100 values at most in one statement.

## Deploy

Merging to `main` does not deploy it. In `apps/sorties`:

```sh
pnpm db:migrate:remote   # when there is a new migration
pnpm build && pnpm run deploy
```
