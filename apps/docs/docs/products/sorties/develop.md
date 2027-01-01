---
position: 4
label: Develop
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
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `sorties` client of Accounts            |
| `GOOGLE_CLIENT_SECRET`   | secret / `.dev.vars` | connecting a Google Calendar                |
| `VITE_PUBLIC_GOOGLE_MAPS_KEY` | build, optional | the Google map. Without it, places are found by name only |
| `VITE_SITE`              | build, optional      | the address of the site                     |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of Accounts                     |
| `VITE_TRANSFERT_SITE`    | build, optional      | the address of Transfert                    |
| `VITE_REIYA_SITE`        | build, optional      | the address of Reiya                        |
| `VITE_GOOGLE_API`        | development only     | a stand-in for Google                       |

The Google Cloud project of the client needs the **Google Calendar API** turned
on. Without it people can connect, but every read fails, and the log says
`closed`.

One flag: `place-pin`, the Google map to choose a place on and to find each other
on. Off, places are found by name only, and people are a list, for example when
the map costs too much.

## Change a limit

The hours that the agenda shows, how long a position stays on the map, how often
a calendar is read: each has a usual value and the name of a variable in
`src/lib/policy.ts`. Change the usual value there, or set the variable in `vars`
of `wrangler.jsonc`:

```jsonc
"vars": { "CALENDAR_FRESH_FOR": "5 minutes" },
```

What pages follow has a name that begins with `VITE_`, and is set when the app
is built. The Worker then follows the same. A value that makes no sense fails
what needs it, with the name of the variable in the log.

## Stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| API       | Effect RPC at `/rpc`, and plain routes for files              |
| Data      | D1 through Drizzle, R2 for the photos from before             |
| Sign-in   | better-auth, with Accounts                                    |
| Live      | a Durable Object for each sortie, over a WebSocket            |
| Calendar  | Google Calendar, linked to an account                         |
| Flags     | Cloudflare Flagship, through `@shikanime-studio/flags`        |

## Routes

### Pages

| Route             | What it is                                     |
| ----------------- | ---------------------------------------------- |
| `/`               | the landing page, or the question that makes a sortie and your list. The search is in `?q=`, the step in `?status=` |
| `/new`            | what older links open. It leads to `/`         |
| `/s/$token`       | a sortie, for everyone. Who runs it changes it there |
| `/sorties/$id`    | what older links open. It leads to `/s/$token` |

### API

| Route                                                  | What it does                          |
| ------------------------------------------------------ | ------------------------------------- |
| `/api/places`                                          | finds places by name, or names a position |
| `/api/share/$token/photos/$photoId`                    | a photo, for who has the link         |
| `/api/deliveries/$delivery/$position`                  | a file on its way to Transfert        |
| `/api/share/$token/calendar`                           | the date as an `.ics` file            |
| `/api/share/$token/live`                               | a WebSocket with the positions that people share. `src/server.ts` answers it |

Everything else is an RPC, listed in `packages/sorties-sdk/src/contract.ts`.

## Source map

| Path                  | What it holds                                              |
| --------------------- | ---------------------------------------------------------- |
| `src/lib/sortie/sortie.ts`   | what a sortie can be, and where it is on a map              |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/lib/policy.ts`           | the limits and times, each with its variable               |
| `src/lib/planner/planner.ts`  | finding a date. Pure: it reads no clock and no calendar    |
| `src/lib/planner/calendar.ts` | Google Calendar, as a service that tests replace           |
| `src/lib/planner/zone.ts`     | time on the clock of a place, and instants                 |
| `src/lib/sortie/sharing.ts`  | tokens, guests, calendar links, `.ics`                     |
| `src/lib/sortie/moment.ts` | whether a sortie is to come, on its day, or over     |
| `src/lib/sortie/page-parts.ts` | the order in which a page is read                |
| `src/lib/sortie/details.ts` | the guests, changed on its page                        |
| `src/lib/planner/plan.ts` | the planner's requests                                     |
| `src/lib/delivery/`   | the files of a sortie                                      |
| `src/lib/sortie/new-sortie.ts` | making a sortie |
| `src/lib/sortie/shown.ts` | sorties as their pages have them, for who is on one and for who has its link |
| `src/lib/sortie/joining.ts` | joining by the link |
| `src/lib/failures.ts` | the words for each error that the server can give |
| `src/rpc/handlers.ts` | the other requests                                         |
| `src/lib/subject/`    | what a sortie is about: kept, and the sortie that its card starts |
| `src/lib/people/`     | whom someone can invite, and finding them by name          |
| `packages/foundation/src/places/` | finding a place, and the Google map, as in Fade |
| `src/lib/live/`       | where people are on the day: the object and the page's end |
| `src/lib/database.ts` | who takes part in a sortie, and as what                    |
| `src/lib/news/`       | what people are told, and telling it through Accounts      |
| `src/lib/draft.ts`    | what was typed and not sent, for one tab                   |
| `src/hooks/useNewSortie.ts` | making a sortie, for the start page                  |
| `src/i18n/messages.ts` | the texts in English, French and Japanese                |

## Places

The map is Google's, and the names are from OpenStreetMap. Fade has the same, to
say where a photo was taken.

- Google bills each map that is opened, after the free ones of the month. So it
  is loaded when someone presses **Choose on the map**, and not before. That
  also keeps Google from learning of everyone who adds a place. The map of **On
  the day** is loaded once somebody shares, and moving people on it is free.
- Names and addresses from Google may not be shown beside a map by a customer in
  the [European Economic Area](https://developers.google.com/maps/comms/eea/places),
  and its positions may not be kept for more than 30 days. A sortie keeps its
  place, so nothing from Google's Places or Geocoding is used.
- The names come from [Photon](https://github.com/komoot/photon), as the
  [rules of Nominatim](https://operations.osmfoundation.org/policies/nominatim/)
  forbid searching while someone types. Its public server is for occasional
  searches. With many people, run one of our own.

To get a key, enable only the Maps JavaScript API in the Google Cloud console,
and restrict the key to that API and to `https://sorties.shikanime.studio/*`.
Browsers see the key, so this is what protects it. Set
`VITE_PUBLIC_GOOGLE_MAPS_KEY` when you build. Fade has a key of its own, for
`https://fade.shikanime.studio/*`. In one Google project, both count for the same
free maps and the same daily limit.

## Known pitfalls

- The first deployment with `LivePositions` has to be `wrangler deploy`:
  `wrangler versions upload` can't make a new Durable Object. Going back to a
  version from before it isn't possible either.
- Each deployment closes the sockets of `LivePositions`. The pages connect again
  by themselves.
- A Worker can't reach itself through its own address. On the server, loaders
  call the handlers directly (`src/rpc/client.ts`).
- Nothing reads or writes the table `notification`. Sorties tells people through
  Accounts (`src/lib/news/`).
- Drafts hold the addresses of guests. Keep them in `sessionStorage`, and clear
  them on signing out.
- D1 takes 100 values at most in one statement.

## Deploy

Merging to `main` applies its new migrations, and then deploys it: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).
