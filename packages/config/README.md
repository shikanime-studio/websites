# @shikanime-studio/config

How every workspace is built, checked and tested. A workspace keeps its own
config files, as its tools look for them, but each holds only what is its own.

| Entry          | Gives                                | For                                     |
| -------------- | ------------------------------------ | --------------------------------------- |
| `./eslint`     | `appLint`, `studioLint`, `reactLint` | `eslint.config.ts`                      |
| `./tsconfig/*` | `app`, `site`, `library`             | `tsconfig.json`                         |
| `./vite`       | `studioApp`                          | `vite.config.ts` of a TanStack app      |
| `./astro`      | `studioSite`                         | `astro.config.mjs` of a site            |
| `./vitest`     | `componentTests`, `moduleTests`      | `vitest.config.ts`                      |
| `./playwright` | `studioBrowserTests`                 | `playwright.config.ts`                  |
| `./settings-page` | `testSharedSettings`, `chooseInSettings` | `tests/e2e`                     |
| `./drizzle`    | `studioDatabase`                     | `drizzle.config.ts` of a D1 database    |

## A new app

```json
{ "extends": "@shikanime-studio/config/tsconfig/app.json" }
```

```ts
// eslint.config.ts: its own rules go in as arguments
export default appLint(studioWordsLint);

// vite.config.ts: its own plugins go before or after
export default defineConfig({ plugins: [devtools(), studioApp("reiya")] });

// vitest.config.ts
export default defineConfig({ test: componentTests });

// playwright.config.ts
export default studioBrowserTests({ app: "reiya" });
```

Give the app a port of its own in `packages/design/src/ports.ts`. `pnpm dev`, the
browser tests and the other apps all take it from there.

## The same everywhere

`src/workspaces.ts` lists the scripts that every workspace has and what they
run, and its test reads all of them. It also refuses a version that is not from
the catalog in `pnpm-workspace.yaml`. How files are called, by their folder, is
a rule of ESLint in `src/eslint.ts`.

## Good to know

- The plugins of ESLint and Vite are dependencies here, so an app does not list
  them. It still lists the tools it runs: `eslint`, `typescript`, `vite`,
  `vitest`, `wrangler`. A site also lists `prettier-plugin-astro`, which
  Prettier looks for next to the file it formats.
- Drizzle works on the local database. `REMOTE=true` is the only way to the one
  people use, and needs `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID` and
  `CLOUDFLARE_API_TOKEN`.
- `packages/design` keeps its own config files, because this package is built
  on it.
- The browser tests of `fade` and `transfert` keep their own too: they have
  little in common with the others. `apps/hikari` is only a redirect, and has
  few of the scripts.
