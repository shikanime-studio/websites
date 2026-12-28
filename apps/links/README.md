# Links

One page of links for each person of the studio, to put in a profile elsewhere.

**Live:** <https://links.shikanime.studio/shikanime>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm dev                 # http://localhost:3105
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

The links of a person are in `src/pages/[...language]/<name>/index.astro`.

## Documentation

- [Using Links](../docs/docs/products/links/index.md)
- [Developing it](../docs/docs/products/links/develop.md)
- [Architecture](../docs/docs/products/links/architecture.md)
