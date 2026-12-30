# @shikanime-studio/config

How every workspace is built, checked and tested. A workspace keeps its own
config files, as its tools look for them, but each holds only what is its own.

| Entry          | Gives                                | For                                     |
| -------------- | ------------------------------------ | --------------------------------------- |
| `./eslint`     | `appLint`, `packageLint`, `studioLint`, `reactLint`, `failureLint` | `eslint.config.ts`       |
| `./tsconfig/*` | `app`, `site`, `library`             | `tsconfig.json`                         |
| `./vite`       | `studioApp`                          | `vite.config.ts` of a TanStack app      |
| `./vite`       | `studioService`                      | `vite.config.ts` of a Worker without pages |
| `./astro`      | `studioSite`                         | `astro.config.mjs` of a site            |
| `./vitest`     | `componentTests`, `moduleTests`      | `vitest.config.ts`                      |
| `./playwright` | `studioBrowserTests`                 | `playwright.config.ts`                  |
| `./settings-page` | `testSharedSettings`, `chooseInSettings` | `tests/e2e`                     |
| `./icon-tooltips` | `testIconTooltips`, `expectTooltips` | `tests/e2e`                     |
| `./own-logo` | `testOwnLogo`                       | `tests/e2e`                             |
| `./reported-failure` | `testReportedFailure` | `tests/e2e` |
| `./playwright` | `offlineBrowserTests`                | `playwright.offline.config.ts`          |
| `./offline-tests` | `opensOffline`, `saysWhenOffline`, `visit`, `goOffline` | tests in `tests/offline`             |
| `./attention`        | `warningSign`, `trouble`, `troubleWith`                               | tests of what is wrong                     |
| `./phone-page` | `testOnPhones`, `expectFitForPhone`, `phone` | `tests/e2e/phone.spec.ts`         |
| `./share-sheet` | `answerShareSheet`                  | tests that send a link                  |
| `./drizzle`    | `studioDatabase`                     | `drizzle.config.ts` of a D1 database    |
| `./tables`     | `faultsOfSchema`                     | `src/schema.spec.ts` of a database      |
| `./migrations` | `migrated`, `faultsOfMigrations`     | `src/schema.spec.ts` of a database      |

## A new app

```json
{ "extends": "@shikanime-studio/config/tsconfig/app.json" }
```

```ts
// eslint.config.ts: its own rules go in as arguments
export default appLint(studioWordsLint);

// vite.config.ts: its own plugins go before or after
export default defineConfig({
  plugins: [studioApp({ app: "reiya" })],
});

// vitest.config.ts
export default defineConfig({ test: componentTests });

// playwright.config.ts
export default studioBrowserTests({ app: "reiya" });
```

Give the app a port of its own in `packages/design/src/ports.ts`. `pnpm dev`, the
browser tests and the other apps all take it from there.

A test with several people opens a browser for each with `ownBrowser`, from
`@shikanime-studio/config/own-browser`. It closes those of earlier tests, which
would go on in the background and slow down every test after them.

## On a phone

`testOnPhones` opens the pages it is given at 320px and at a width drawn up to
430px. Each has to fit without moving sideways, have no text under 12px and no
key under 40px, and nothing that can be pressed while it can't be seen. Every
app has a `tests/e2e/phone.spec.ts` with its pages: add a new page to it.
`expectFitForPhone` checks a page that takes steps to reach.

## The same everywhere

`src/workspaces.ts` lists the scripts that every workspace has and what they
run, and its test reads all of them. It also refuses a version that is not from
the catalog in `pnpm-workspace.yaml`. How files are called, by their folder, is
a rule of ESLint in `src/eslint.ts`.

## Without a connection

Every app installs like an app of the phone and opens without a connection.
`studioApp` and `studioSite` bring the service worker of
[`offline`](../offline). The app brings `public/site.webmanifest` and its icons,
and `src/manifests.spec.ts` checks them.

[`icons`](../icons) draws the icons.

`pnpm test:offline` builds the app, opens it, cuts the connection and opens it
again. It is not part of `pnpm test:e2e`, which runs on the development server:
there is no service worker in development, or it would hide what one just wrote.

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
  little in common with the others.
