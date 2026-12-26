# Sorties

Photoshoots and days out, planned on one link: say what it is, send the
link, and choose a date that everyone has free. It replaces Hikari, and does
all that Hikari did for cosplay shoots.

It is meant to live at <https://sorties.shikanime.studio>. It is not deployed
yet: see [Taking over from Hikari](#taking-over-from-hikari).

## Two kinds of sortie

| Kind   | For                                               | Runs through                                        |
| ------ | ------------------------------------------------- | --------------------------------------------------- |
| Shoot  | a photographer, the client who asks, and the cast | requested, accepted, date set, completed, delivered |
| Outing | friends: dinner, a museum, a walk                 | planned, date set, done                             |

## What it does

- **Create** (`/new`): a title, a place, and either a date or a window of
  days to look for one in. A shoot also takes characters, a call sheet and a
  photographer. Someone who leaves the photographer empty runs it themselves.
- **Find a date**: each person who joins can connect their Google Calendar.
  The planner shows when everyone whose calendar was read is free. Someone
  whose calendar was not read is shown as such, never as free. Whoever runs
  the sortie chooses the date, and can have it written in their Google
  Calendar, for which Google invites the guests.
- **Share** (`/s/<token>`): the link is the key. Anyone who has it reads the
  date, the place and the photos, without an account. Only people who joined
  see who is free and the addresses of the guests.
- **Run a shoot** (`/sorties/<id>`): status, call sheet, invitation links by
  role that can expire and be revoked, photo delivery to R2.
- **Public page** (`/<handle>`): a photographer's profile, with coming shoots
  and delivered work. Outings never show there.

English, French and Japanese. The profile and the forms for the cast and the
invitation links are in English only.

## What is read from a calendar

Only the times someone is busy (`calendar.freebusy`), only within the days of
the sortie, and only after they connect a calendar to it. Writing the event
needs a second permission (`calendar.events`), asked of whoever runs the
sortie when they want it. Both are links to an account that already exists:
nobody signs in with Google. Leaving a sortie deletes the busy times that
were read for it.

## Develop

```sh
pnpm install                              # repo root
pnpm db:migrate:local
pnpm dev --port 3107
pnpm check && pnpm lint && pnpm test      # types, eslint, Vitest
pnpm test:e2e                             # Playwright
```

The browser tests need no account and no network. They start the app with
`SORTIES_OFFLINE=true`, which leaves out the flags from Cloudflare, and
answer for Google Calendar themselves (`tests/e2e/google.ts`). In development
only, an account can be made with a password (`/api/auth/sign-up/email`).

## Environment

| Name                     | Where                | Purpose                                     |
| ------------------------ | -------------------- | ------------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                          |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `sorties` client of the Accounts Center |
| `GOOGLE_CLIENT_SECRET`   | secret / `.dev.vars` | connecting a Google Calendar                |
| `GOOGLE_MAPS_API_KEY`    | secret, optional     | finding places; OpenStreetMap without it    |
| `VITE_SITE`              | build                | the address of the site                     |
| `VITE_ACCOUNTS_SITE`     | build                | the address of the Accounts Center          |
| `VITE_GOOGLE_API`        | development only     | a stand-in for Google                       |

The flag `place-pin` (a pin on the map that can be moved) comes from
Cloudflare Flagship. Without an answer the app uses its fallback.

## Data

The database and the bucket are Hikari's, so no data moves: a shoot is a row
of `commissions` in the D1 database `hikari`, and `src/schema.ts` gives the
tables their new names. Migration `0007_sorties_planner` only adds columns
with defaults and two tables, so that Hikari keeps working on the same
database until it is taken down.

## Taking over from Hikari

Each step needs the owner of the accounts. Nothing changes for visitors
before step 5.

1. Register the client `sorties` on the Accounts Center, with the redirect
   `https://sorties.shikanime.studio/api/auth/callback/accounts`, and add
   `https://sorties.shikanime.studio/api/auth/callback/google` to the Google
   OAuth client. Google calls the two calendar permissions sensitive: until
   it has verified the app, only 100 test users named in the console can
   connect a calendar. Everything else works without.
2. Set the three secrets above on the Worker `sorties`.
3. `pnpm db:migrate` adds the planner to the live database.
4. `pnpm run deploy`, then sign in on sorties.shikanime.studio and open an
   existing shoot.
5. Redirect `hikari.shikanime.studio/*` to the same path on
   `sorties.shikanime.studio`. Links that were shared (`/s/…`) and
   `/commissions/…` keep working.
6. Point the Accounts Center at Sorties and remove `apps/hikari`.

Until step 5, going back means doing nothing: Hikari still runs.
