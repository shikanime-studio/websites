# Sorties

Going out together: a date, a place, who is coming, and where everyone is on the
day. One link for all of it.

Read the `AGENTS.md` of the root and `apps/AGENTS.md` first.

```sh
pnpm -C apps/sorties db:migrate:local
pnpm -C apps/sorties dev        # http://localhost:3107
pnpm -C apps/sorties check
pnpm -C apps/sorties lint
pnpm -C apps/sorties test
pnpm -C apps/sorties test:e2e
```

## Copy from

| To make | Copy |
| --- | --- |
| a part of a sortie's page | `src/components/when-where/WhenWhere.tsx` |
| a component test | `src/components/sortie/StatusBadge.spec.tsx` |
| a rule without a clock or a database | `src/lib/sortie/moment.ts` |
| a browser test with several people | `tests/e2e/guests.spec.ts` |

## Where things are

| Path | What |
| --- | --- |
| `src/lib/sortie` | what a sortie is, its guests and its link |
| `src/lib/planner` | finding a date |
| `src/lib/live` | positions on the day, in a Durable Object |
| `src/lib/delivery` | sending files, through Transfert |
| `packages/foundation/src/places` | finding a place, and the map, as in Fade |
| `src/rpc/handlers.ts` | the calls |
| `src/i18n/messages.ts` | the words |

The whole list is "Source map" in
`apps/docs/docs/products/sorties/develop.md`.

## Careful

- Keep it simple: a date, a place, who comes, positions, files. No photoshoots.
- Google bills each map that is opened. Load it only after a press, as
  `src/components/place/PlaceField.tsx` does.
- Use nothing of Google's Places or Geocoding. Names of places come from
  OpenStreetMap.
- Drafts hold addresses of guests: only in `sessionStorage`, and cleared on
  signing out.
- Outside the tests, `dev` reads the live flags and asks for a Cloudflare login.
  The browser tests don't.
- Do not run its browser tests beside those of Accounts or Transfert. They share
  servers.
