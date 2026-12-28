# Sorties

Going out together, planned on one link: say what it is, send the link, and
choose a date that everyone has free. It took over from
[Hikari](../hikari/README.md), whose addresses lead here.

**Live:** <https://sorties.shikanime.studio>

- Outings of any kind, and photoshoots, which add a photographer, a cast and
  delivered photos.
- Finds a time that is free in everyone's Google Calendar. Only busy times are
  read, never what they are for.
- Anyone with the link can follow, without an account.

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:3107
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright, without an account or a network
```

Its database and bucket are named `hikari`, after the app it took over from.

## Documentation

- [Using Sorties](../docs/docs/products/sorties/index.md)
- [Technical](../docs/docs/products/sorties/technical.md): settings, routes,
  where things are
- [Architecture](../docs/docs/products/sorties/architecture.md): the data, the
  steps, finding a date, rights

## Deploy

Merging does not deploy it. `pnpm db:migrate:remote` when there is a new
migration, then `pnpm build && pnpm run deploy`.
