# Reiya

Merch, artists and conventions. Artists add their own merch. The rest comes
from its database and from Wikidata.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/reiya db:migrate:local
pnpm -C apps/reiya dev        # http://localhost:3103
pnpm -C apps/reiya check
pnpm -C apps/reiya lint
pnpm -C apps/reiya test
pnpm -C apps/reiya test:e2e
pnpm -C apps/reiya db:seed    # made-up content for the local database
```

## Copy from

| To make | Copy |
| --- | --- |
| a page that is found by search engines | `src/routes/explore.tsx` |
| a list of cards with filters | `src/components/explore/MerchShelf.tsx` |
| a page of one thing | `src/routes/items/$id.tsx` |
| a component test | `src/components/explore/FilterChoice.spec.tsx` |
| a source of data | `src/lib/sources/wikidata.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/rpc/handlers.ts` | turns rows into cards |
| `src/lib/items.ts`, `src/lib/merch.ts` | read from the database |
| `src/lib/own-merch` | what artists add, its pictures, and reports |
| `src/lib/sources` | what is read from others every hour |
| `src/lib/price.ts` | prices, in every currency and language |
| `packages/reiya-sdk` | the calls, and what other apps may ask |
| `seeds/conventions.sql` | the conventions |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/reiya/develop.md`.

## Careful

- The `slug` of a convention is its address, and other apps keep it. Never
  change one.
- `starts_on` and `ends_on` are days, in the zone of the event. Do not make a
  `Date` of them to show or compare them. "Today" is the day at the event, so
  not the day in UTC.
- Read merch with `getMerch`, which leaves out what was taken down.
- Read `images` with `normalizeImages`.
- Check the license of a source before you add it. Write down no fact that you
  did not check.
- Money is an amount and a currency. Write it with `src/lib/price.ts`.
