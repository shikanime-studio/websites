# Studio site

The front page of Shikanime Studio: one page that says what the studio is and
makes and leads to its apps.

**Live:** <https://shikanime.studio>

## Run it

```sh
pnpm install             # once, at the root of the repository
pnpm dev                 # http://localhost:3106
pnpm check && pnpm lint
pnpm test                # Vitest
pnpm test:e2e            # Playwright
```

The apps it lists come from `packages/design/src/apps.ts`. Everything the site
says, in English, French and Japanese, is in `src/i18n/messages.ts`.

## Documentation

- [Using the site](../docs/docs/products/www/index.md): its sections, and
  changing what they say
- [Developing it](../docs/docs/products/www/develop.md)
- [Architecture](../docs/docs/products/www/architecture.md)
