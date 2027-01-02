# @shikanime-studio/config

How every workspace is built, checked and tested. A workspace keeps its own
config files, as its tools look for them, but each holds only what is its own.

| Entry                | Gives                                                              | For                                     |
| -------------------- | ------------------------------------------------------------------ | --------------------------------------- |
| `./eslint`           | `appLint`, `packageLint`, `studioLint`, `reactLint`, `failureLint`, `smallFunctionsLint`, `choicesLint`, `platformLint` | `eslint.config.ts`                      |
| `./tsconfig/*`       | `app`, `library`                                                   | `tsconfig.json`                         |
| `./vite`             | `studioApp`                                                        | `vite.config.ts` of a TanStack app      |
| `./sized-pictures`   | `sizedPictures`, which makes pictures smaller                      | `vite.config.ts`                        |
| `./vitest`           | `componentTests`, `moduleTests`                                    | `vitest.config.ts`                      |
| `./playwright`       | `studioBrowserTests`                                               | `playwright.config.ts`                  |
| `./settings-page`    | `testSharedSettings`, `chooseInNavbar`, `openSettings`             | `tests/e2e`                             |
| `./icon-tooltips`    | `testIconTooltips`, `expectTooltips`                               | `tests/e2e`                             |
| `./leaving-markers`  | `testLeavingMarkers`, `expectLeavingMarked`                        | `tests/e2e`                             |
| `./own-logo`         | `testOwnLogo`                                                      | `tests/e2e`                             |
| `./reported-failure` | `testReportedFailure`                                              | `tests/e2e`                             |
| `./picture-run`      | `pictureRun`                                                       | `playwright.pictures.config.ts`         |
| `./playwright`       | `offlineBrowserTests`                                              | `playwright.offline.config.ts`          |
| `./offline-tests`    | `opensOffline`, `saysWhenOffline`, `connectionGone`, `refusedChange`, `visit`, `goOffline` | tests in `tests/offline`                |
| `./phone-page`       | `testOnPhones`, `expectSameNavbar`, `phone`                        | `tests/e2e/phone.spec.ts`               |
| `./accessible-page` | `testAccessible`, `expectAccessible`, `expectKeyboard` | `tests/e2e`, for windows and pages behind a sign-in |
| `./steady-page`      | `expectSteady`                                                     | `tests/e2e`, for pages behind a sign-in |
| `./stand-in`         | `standIn`, `googleHere`                                            | `tests/e2e/google.ts`                   |
| `./share-sheet`      | `answerShareSheet`                                                 | tests that send a link                  |
| `./drizzle`          | `studioDatabase`                                                   | `drizzle.config.ts` of a D1 database    |
| `./tables`           | `faultsOfSchema`                                                   | `src/schema.spec.ts` of a database      |
| `./local-database` | `changeRows`, `askDatabase`, `changeDatabase` | `tests/testings` |
| `./when-alive` | `whenAlive`, which waits until a page takes clicks | `tests/testings` |
| `./migrations`       | `migrated`, `faultsOfMigrations`                                   | `src/schema.spec.ts` of a database      |

`src/app-builds.ts` says how Cloudflare builds each app, and which changes start
a build. `alchemy.run.ts` sets that up.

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
export default defineConfig({
  test: componentTests({ pages: ["src/lib/draft.spec.ts"] }),
});

// playwright.config.ts
export default studioBrowserTests({ app: "reiya" });
```

`componentTests` runs each `.spec.tsx` in Chromium, and all other tests in Node.
`pages` lists the others that need a page. An app also needs
`@vitest/browser-playwright` and, to render, `vitest-browser-react`. The plugin
of TanStack Start is not there, so `src/start-on-page.ts` stands in for what
components use of it.

Each of those files starts with nothing in `localStorage` and `sessionStorage`
(`src/empty-storage.ts`), as they share one page address.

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

Each page is also loaded on a phone and on a computer, with answers that come
late, and nothing on it may move by itself. `expectSteady` does that for the
pages of who is signed in. It lists what moved, from where to where. The browser
measures it, so it works in Chromium only.

## For everyone

In the narrowest window it also opens each page in every language, and finds
words that are cut off or stick out of their button. `expectFitting` of
`./fitting` looks for the same on a page as it is now. Names that people gave
are the same in all languages, and may end in dots.

`testOnPhones` also checks each page against the European rules, in light and in
dark, on a phone and on a computer. `src/accessible/` has one file for each kind
of fault: the rules of axe, faint text, motion, the keyboard and text that is
spaced out. axe gives up on text over the lines of the grid, so
`faint-text.ts` measures it again.

What a page may do and what no program can tell is in [the design
system](../../apps/docs/docs/design/foundations/accessibility.md).

## The same everywhere

`src/workspaces.ts` lists the scripts that every workspace has and what they
run, and its test reads all of them. It also refuses a version that is not from
a named catalog in `pnpm-workspace.yaml`: `catalog:runtime`, never `catalog:`.
How files are called, by their folder, is a rule of ESLint in `src/eslint.ts`.

## What ESLint checks

`src/lint-rules.ts` names every rule for code and for components, instead of a
preset: a new version of a plugin brings no rule by surprise. A rule goes in
there once its plugin has it. `src/eslint.ts` holds what is about our folders:
the size of a component, what a package may do.

A plugin comes from ESLint, TypeScript, React or TanStack. What others offered is
in `src/rules`, as short rules of our own:

- `files/name` — How a file is called
- `order/…` — The order of imports, exports and their names. `pnpm lint:fix` puts
  them in order, unless a comment stands in between
- `modern/…` — Older ways to write something that the language has a shorter or
  safer one for. A new one is a line in `modern.ts`: what to refuse, as a
  selector of ESLint, and what to write in its place
- `comments/echo` — A comment that only says what the line under it says. A
  workspace takes it with `commentsLint()`, and a package with
  `commentsLint({ isInDocs: true })`, which leaves the comments of its exports
  alone, as Docs shows them. `packageLint` has it already
- `names/one-name` — A second name for the same thing, `const a = b`. One that is
  there for a reason, such as what a public API calls it, says the reason after
  an `eslint-disable-next-line`
- `react/…` — What React has a newer way for, what it can't follow, and effects
  that start something and never end it. `react/fast-refresh` lets a file with a
  component export nothing else, so that a page keeps its state while someone
  works on it
- `a11y/…` — What someone can't use who doesn't see the page, or has no mouse.
  `html.ts` holds what HTML and WAI-ARIA say about elements and roles. A rule
  looks at one tag, so it says nothing of the whole page, such as its contrast

Slow regular expressions are found by CodeQL, on GitHub.

It reads code only. `nix fmt` looks after the layout of every file, those that a
tool writes too: run it after `drizzle-kit generate` or `pnpm build:theme`. A
file is never left out. Where the formatter and a tool disagree, set the tool,
as `studioApp` does for the route tree.

## Without a connection

Every app installs like an app of the phone and opens without a connection.
`studioApp` brings the service worker of
[`offline`](../offline). The app brings `public/site.webmanifest` and its icons,
and `src/manifests.spec.ts` checks them.

[`icons`](../icons) draws the icons.

`pnpm test:offline` builds the app, opens it, cuts the connection and opens it
again. It is not part of `pnpm test:e2e`, which runs on the development server:
there is no service worker in development, or it would hide what one just wrote.

## Good to know

- The plugins of ESLint and Vite are dependencies here, so an app does not list
  them. It still lists the tools it runs: `eslint`, `typescript`, `vite`,
  `vitest`, `wrangler`.
- Drizzle works on the local database. `REMOTE=true` is the only way to the one
  people use, and needs `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_DATABASE_ID` and
  `CLOUDFLARE_API_TOKEN`.
- `packages/design` keeps its own config files, because this package is built
  on it. It takes `src/lint-rules.ts` by its path.
- The browser tests of `fade` and `transfert` keep their own too: they have
  little in common with the others.
