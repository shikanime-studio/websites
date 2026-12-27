---
sidebar_position: 2
sidebar_label: Technical
---

# Reiya: technical

The code is in
[`apps/reiya`](https://github.com/shikanime-studio/websites/tree/main/apps/reiya).

## Stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| Images    | `unpic`                                                       |
| API       | Effect RPC at `/rpc`                                          |
| Data      | D1 through Drizzle                                            |
| Sign-in   | better-auth, with the Accounts Center                         |

## Commands

```sh
pnpm db:migrate              # the local database
pnpm db:seed                 # fills it with made-up content
pnpm dev --port 3103
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

The seed is the same each time, except for who is linked to what. Conventions
come from `seeds/conventions.sql`.

Signing in needs the Accounts app on port 3101 and a client named `reiya`: see
[Accounts](../accounts/technical#register-an-app).

## Settings

| Name                     | Where                | Purpose                                   |
| ------------------------ | -------------------- | ----------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                        |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `reiya` client of the Accounts Center |
| `VITE_SITE`              | build, optional      | the address of the site                   |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center        |

## Requests

`getCategories`, `getSessionUser`, `getMerchs`, `getArtists`, `getEvents`,
`getCharacters` and `getShowcases`. They take nothing and only read. All but the
first two answer with the same shape, `CardData`.

## Where things are

| Path                          | What it holds                                  |
| ----------------------------- | ---------------------------------------------- |
| `src/rpc/contract.ts`         | the requests and `CardData`, as schemas        |
| `src/rpc/handlers.ts`         | turns rows into cards                          |
| `src/rpc/client.ts`           | one atom per request                           |
| `src/rpc/page-data.ts`        | what a page needs before it opens              |
| `src/lib/items.ts`            | reads from the database                        |
| `src/hooks/useCardResult.ts`  | says once that a list could not be loaded      |
| `src/components/items/Gallery.tsx`  | the grid of cards, and the window that opens, in `?open=` |
| `src/lib/following.ts`        | the tabs of **Following**, in `?tab=`          |
| `src/i18n/messages.ts`        | the texts in English, French and Japanese      |
| `scripts/seed.ts`                 | makes the made-up content                      |

## Traps

- `image_urls` is JSON in a text column, and comes back as text when raw SQL
  wrote it. Read it with `normalizeImages`.
- The search happens in the browser, over lists that are loaded whole.

## Deploy

Merging to `main` deploys it. Apply a new migration first:
`pnpm db:migrate --remote`.
