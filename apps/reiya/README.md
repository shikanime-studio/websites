# Reiya

A gallery of merch, the artists and circles who make it, their characters, and
the conventions where they sell it.

**Live:** <https://reiya.shikanime.studio>

- Series and characters fed from Wikidata, every hour.
- Explore by kind, and search titles and makers.
- Sign-in with a Shikanime Studio account.
- In English, French and Japanese.
- Following and filters are drawn but do not work yet: see
  [what is not there yet](./guide/index.md#not-there-yet).

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm db:seed             # made-up content
pnpm dev                 # http://localhost:3103
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

Signing in needs [Accounts](../accounts/README.md) on port 3101, and two secrets
in `.dev.vars`: `BETTER_AUTH_SECRET` and `ACCOUNTS_CLIENT_SECRET`.

## Documentation

- [Using Reiya](./guide/index.md)
- [Developing it](../docs/docs/products/reiya/develop.md): settings, requests,
  where things are, deploying
- [Architecture](../docs/docs/products/reiya/architecture.md): cards, the data,
  sign-in
