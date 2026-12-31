# Links

Everyone's own page of links, at their handle, with their next sorties and a QR
code.

**Live:** <https://links.shikanime.studio>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm db:migrate:local
pnpm dev                 # http://localhost:3105
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

Signing in needs [Accounts](../accounts/README.md) beside it.

## Documentation

- [Using Links](guide/index.md)
- [Developing it](../docs/docs/products/links/develop.md)
- [Architecture](../docs/docs/products/links/architecture.md)
