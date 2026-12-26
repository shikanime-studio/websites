# Docs

The documentation of Shikanime Studio and Shikanime Labs: the platform, its
services, and three pages for each app.

**Live:** <https://docs.shikanime.studio>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm dev                 # http://localhost:3000
pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
pnpm build               # fails on a broken link
```

The pages are Markdown files in `docs/`, one folder for each section. Merging to
`main` does not deploy them: see the technical page.

## Documentation

- [Using the docs](docs/products/docs/index.md): the sections, and changing a
  page
- [Technical](docs/products/docs/technical.md): writing a page, deploying
- [Architecture](docs/products/docs/architecture.md)
