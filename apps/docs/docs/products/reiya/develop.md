---
position: 2
label: Develop
---

# Develop Reiya

Run Reiya on your computer, change it, and deploy it. The code is in
[`apps/reiya`](https://github.com/shikanime-studio/websites/tree/main/apps/reiya).

## Before you begin

- [Set up your computer](../../contributing/get-started.md).
- To sign in, run [Accounts](../accounts/develop.md) on port 3101, and
  [register a client](../accounts/guides/register-an-app.md) named `reiya`.

## Run it

```sh
pnpm db:migrate:local
pnpm db:seed                 # fills it with made-up content
pnpm dev                     # http://localhost:3103
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

The seed is the same each time, except for who is linked to what. Conventions
come from `seeds/conventions.sql`.

## Settings

| Name                     | Where                | Purpose                                   |
| ------------------------ | -------------------- | ----------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                        |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `reiya` client of Accounts            |
| `VITE_SITE`              | build, optional      | the address of the site                   |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of Accounts                   |

## Change what Reiya may do

The client `reiya` in Accounts sees sorties, plans them, and asks who is an
admin. To change it, run
this in `apps/accounts`, which replaces its redirects and permissions. Without
`--local` it changes the live database. Leave out `--out`, so that Reiya keeps
its secret:

```sh
live=https://reiya.shikanime.studio/api/auth/callback
local=http://localhost:3103/api/auth/callback
node scripts/register-client.mjs --id reiya --name Reiya \
  --redirect $live/accounts \
  --redirect $live/accounts-sorties \
  --redirect $live/accounts-sorties-plan \
  --redirect $local/accounts \
  --redirect $local/accounts-sorties \
  --redirect $local/accounts-sorties-plan \
  --uses sorties --uses sorties-plan --own roles
```

Without `--own roles`, people can report merch, but nobody can open `/reports`.

## Change a limit

How much of a source is read each hour, how many characters a page shows: each
has a usual value and the name of a variable in `src/lib/policy.ts`. Change the
usual value there, or set the variable in `vars` of `wrangler.jsonc`:

```jsonc
"vars": { "FEED_PAGES_AN_HOUR": "2" },
```

What pages follow has a name that begins with `VITE_`, and is set when the app
is built. A value that makes no sense fails what needs it, with the name of the
variable in the log. All apps share what a free database takes in a day, so read
the note beside `pagesAnHour` first.

## Stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| API       | Effect RPC at `/rpc`                                          |
| Data      | D1 through Drizzle                                            |
| Sign-in   | better-auth, with Accounts                                    |

## API

`getCategories`, `getMerchs`, `getArtists`, `getEvents` and `getCharacters` take
nothing. Of these, all
but the first answer with the same shape, `CardData`.

`getCharacters` answers with the 60 best known. `findCharacters` takes words, and
looks through the names of all characters and of their series, in Japanese too.

`getItem` and `getArtist` take an id, and answer with what the page of an item
or an artist shows, or with nothing.

What artists do with their own merch is in
`packages/reiya-sdk/src/own-merch.ts`, and is only for who is signed in.
`getReported` and `settleReports` are only for admins of the studio.

`getConvention` takes the name that a convention has in its address, and answers
with its days, place, booths and merch, or with nothing.

Other apps ask for the card of a convention at `/rpc/subjects`, in the language
of their reader. What it holds is in `packages/sdk/src/subjects.ts`. See
[what a sortie is about](../sorties/architecture.md#what-a-sortie-is-about).

## Source map

| Path                               | What it holds                                             |
| ---------------------------------- | --------------------------------------------------------- |
| `packages/reiya-sdk`              | the requests and `CardData`, as schemas                   |
| `src/rpc/handlers.ts`              | turns rows into cards                                     |
| `src/rpc/client.ts`                | one atom per request                                      |
| `src/rpc/page-data.ts`             | what a page needs before it opens                         |
| `src/lib/items.ts`                 | reads from the database                                   |
| `src/lib/merch.ts`                 | merch with its maker, series and conventions              |
| `src/lib/own-merch`                | what artists add, its pictures, and what was reported     |
| `src/routes/pictures/$id.ts`       | answers with a picture of merch                           |
| `src/lib/merch-filter.ts`          | what Explore narrows merch by, and what that finds        |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/lib/policy.ts`                | the limits and times, each with its variable              |
| `src/server.ts`                    | answers requests, and reads the sources every hour        |
| `src/lib/sources/source.ts`        | what a source is, and what it finds                       |
| `src/lib/sources/wikidata.ts`      | series and characters from Wikidata                       |
| `src/lib/sources/feed.ts`          | puts what a source found in the database                  |
| `src/lib/conventions.ts`           | checks what a convention's row holds                      |
| `src/lib/subject-card.ts` | the card that other apps show of a convention |
| `src/lib/sorties.ts` | asks Sorties for someone's sorties to a convention |
| `src/components/convention/PlanWindow.tsx` | plans a sortie over a convention |
| `src/rpc/subjects.ts` | answers the other apps |
| `src/lib/price.ts`                 | reads a price, and writes it in a language                |
| `src/hooks/useCardResult.ts`       | says once that a list could not be loaded                 |
| `src/components/gallery/OpenableCards.tsx` | cards, and the window of a character, in `?open=` |
| `src/components/item`, `src/components/artist` | the pages of an item and an artist |
| `src/lib/search.ts` | what a search finds among the cards |
| `src/lib/kinds.ts`                 | the kinds, in `?tab=` of **Following** and `?type=` of **Explore** |
| `src/i18n/messages.ts`             | the texts in English, French and Japanese                 |
| `scripts/seed.ts`                  | makes the made-up content                                 |

## Feed it from a source

A source is something that knows series, characters or, later, other things, and
that allows Reiya to use what it knows. Every hour the Worker asks each one what
changed. [Reiya architecture](./architecture.md#sources) says how that is kept.

To try it, with `pnpm dev` running:

```sh
curl "http://localhost:3103/cdn-cgi/handler/scheduled"
pnpm wrangler d1 execute reiya --local \
  --command "SELECT * FROM source_run ORDER BY started_at DESC LIMIT 5"
```

To add a source:

1. Check its license. It has to allow a copy that anyone can read, and use by a
   business.
2. Write `src/lib/sources/<name>.ts`, which makes a `Source`. `read` takes the
   cursor that it gave the last time, and answers with one page of what changed
   since. What comes in goes through a Schema.
3. Add it to `src/lib/sources/all.ts`.

For a new kind of thing, add a case to `Found`, a reference to `source_entry`,
and what to write to `feed.ts`.

To correct something, change its row in the database. The next readings keep it.

## Known pitfalls

- Read merch with `getMerch`, which leaves out what was taken down. Another way
  to read `item` has to add `isShown` itself.
- `images` is JSON in a text column, and comes back as text when raw SQL wrote
  it. Read it with `normalizeImages`.
- The `slug` of an event is its address, and other apps keep it. Never change the
  one of a convention that is online.
- `starts_on` and `ends_on` are days, "2027-07-08", in the zone of the event.
- The search happens in the browser, over lists that are loaded whole. Only
  characters are searched on the server, as there are thousands. Each search
  reads all of their names.
- `lower()` of SQLite only knows the letters of English: "É" is not "é" there.

## Deploy

Merging to `main` applies its new migrations, and then deploys it: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).

The conventions are the list in `seeds/conventions.sql`, each with the page of
its organizer that it was checked against. To put a change to it online:

```sh
pnpm wrangler d1 execute reiya --remote --file=seeds/conventions.sql
```

Running it again corrects what is there, and adds nothing twice.
