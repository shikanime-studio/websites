# Hikari

Plans cosplay photoshoots, from the request to the delivered photos, on one
link. [Sorties](../sorties/README.md) will replace it, so it only gets fixes.

**Live:** <https://hikari.shikanime.studio>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate          # the local database
pnpm dev --port 3102
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

`pnpm dev` reads the feature flags from Cloudflare and needs a login there.

Its database and bucket are shared with Sorties. New migrations go in
`apps/sorties`, and must keep both apps working.

## Documentation

- [Using Hikari](../docs/docs/products/hikari/index.md)
- [Technical](../docs/docs/products/hikari/technical.md)
- [Architecture](../docs/docs/products/hikari/architecture.md)
