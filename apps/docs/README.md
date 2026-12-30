# Docs

The documentation of Shikanime Studio: its products, how to use and change
them, and the machines, clusters and services behind the studio.

**Live:** <https://docs.shikanime.studio>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm dev                 # http://localhost:3104
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
pnpm test:offline        # Playwright, on a build without a connection
pnpm build               # fails on a broken link
```

The pages are Markdown files in `docs/`, one folder for each section. Merging to
`main` deploys them. A page that moves gets a line in `public/_redirects`.
The pages of the libraries are the `README.md` of each package.

## Documentation

- [Using the docs](docs/products/docs/index.md): the sections, and the kinds of
  page
- [Writing documentation](docs/contributing/documentation.md)
- [Developing it](docs/products/docs/develop.md): where things are, deploying
- [Adding a component](docs/design/contribute.md) to the design system
- [Architecture](docs/products/docs/architecture.md)
