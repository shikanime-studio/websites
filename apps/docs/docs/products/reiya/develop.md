---
sidebar_position: 2
sidebar_label: Develop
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
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `reiya` client of the Accounts Center |
| `VITE_SITE`              | build, optional      | the address of the site                   |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center        |

## Stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| Images    | `unpic`                                                       |
| API       | Effect RPC at `/rpc`                                          |
| Data      | D1 through Drizzle                                            |
| Sign-in   | better-auth, with the Accounts Center                         |

## API

`getCategories`, `getMerchs`, `getArtists`, `getEvents`,
`getCharacters` and `getShowcases`. They take nothing and only read. All but the
first answer with the same shape, `CardData`.

`getConvention` takes the name that a convention has in its address, and answers
with its days, place, booths and merch, or with nothing.

Other apps ask for the card of a convention at `/rpc/subjects`, in the language
of their reader. What it holds is in `packages/app/src/access/subjects.ts`. See
[what a sortie is about](../sorties/architecture.md#what-a-sortie-is-about).

## Source map

| Path                               | What it holds                                             |
| ---------------------------------- | --------------------------------------------------------- |
| `src/rpc/contract.ts`              | the requests and `CardData`, as schemas                   |
| `src/rpc/handlers.ts`              | turns rows into cards                                     |
| `src/rpc/client.ts`                | one atom per request                                      |
| `src/rpc/page-data.ts`             | what a page needs before it opens                         |
| `src/lib/items.ts`                 | reads from the database                                   |
| `src/lib/conventions.ts`           | checks what a convention's row holds                      |
| `src/lib/subject-card.ts` | the card that other apps show of a convention |
| `src/rpc/subjects.ts` | answers the other apps |
| `src/lib/price.ts`                 | reads a price, and writes it in a language                |
| `src/hooks/useCardResult.ts`       | says once that a list could not be loaded                 |
| `src/components/gallery/OpenableCards.tsx` | cards, and the window that opens, in `?open=` |
| `src/lib/search.ts` | what a search finds among the cards |
| `src/lib/following.ts`             | the tabs of **Following**, in `?tab=`                     |
| `src/i18n/messages.ts`             | the texts in English, French and Japanese                 |
| `scripts/seed.ts`                  | makes the made-up content                                 |

## Known pitfalls

- `image_urls` is JSON in a text column, and comes back as text when raw SQL
  wrote it. Read it with `normalizeImages`.
- The `slug` of an event is its address, and other apps keep it. Never change the
  one of a convention that is online.
- `starts_on` and `ends_on` are days, "2027-07-08", in the zone of the event.
- The search happens in the browser, over lists that are loaded whole.

## Deploy

Merging to `main` deploys it. Apply a new migration first:
`pnpm db:migrate:remote`.

The conventions are the list in `seeds/conventions.sql`, each with the page of
its organizer that it was checked against. To put a change to it online:

```sh
pnpm wrangler d1 execute reiya --remote --file=seeds/conventions.sql
```

Running it again corrects what is there, and adds nothing twice.
