# Studio site

The front page of Shikanime Studio: one page of slides that says what the studio
makes and leads to its apps.

**Live:** <https://shikanime.studio>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm dev                 # http://localhost:4321
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

The apps it lists are in `src/data/products.ts`, and the slides in
`src/data/slides.ts`.

## Documentation

- [Using the site](../docs/docs/products/www/index.md): keys, and changing what
  it says
- [Technical](../docs/docs/products/www/technical.md)
- [Architecture](../docs/docs/products/www/architecture.md)
