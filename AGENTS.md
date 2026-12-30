# Websites

Shikanime Studio web properties (public sites + apps), managed as a pnpm
workspace monorepo.

**Language:** TypeScript

## Structure

- `apps/*` — One deployable app per folder. A change to an app also updates its
  README and its pages in `apps/docs/docs/products/<app>`, in the shape
  that `apps/docs/docs/contributing/documentation.md` gives:
  - `accounts` — Sign-in of every app (`https://accounts.shikanime.studio`)
  - `docs` — Documentation (`https://docs.shikanime.studio`)
  - `www` — Public-facing studio site (`https://shikanime.studio`)
  - `links` — Link hub / landing page (`https://links.shikanime.studio`)
  - `fade` — Photo editor using WebGPU (`https://fade.shikanime.studio`)
  - `hakurei` — Site of the game Hakurei, with a look of its own
    (`https://hakurei.shikanime.studio`)
  - `reiya` — Merch/community site (`https://reiya.shikanime.studio`)
  - `sorties` — Going out together, planned on one link
    (`https://sorties.shikanime.studio`)
  - `transfert` — Sends files with a link that expires
    (`https://transfert.shikanime.studio`)
- The terms, the privacy page and the legal notice of all apps are in
  `apps/www/src/content/legal`, in three languages. A change to what an app
  keeps about people, for how long, or who else gets it also updates the privacy
  page, and its date
- `packages/*` — What apps share. Set up a new app from `packages/config`
  (build, lint, types, tests) and `packages/app` (sign-in, calls to the
  server, addresses, page root), and change it there, not in one app
- Every app is local first: it installs, opens without a connection, and shows
  what is on the device before it asks the server (`packages/offline`, and "The
  device first" in `packages/app/README.md`)
- Every workspace has the same scripts for the same things (`dev`, `check`,
  `lint`, `test`, `test:e2e`, `build`), its versions from the catalog, and a
  `README.md` that says how to run it
- Each app has its own `wrangler.jsonc` and deploys to Cloudflare via Wrangler

### Inside an app

- `src/routes` or `src/pages` — One file per address. Pages below another go in
  its folder (`settings/profile.tsx`, not `settings.profile.tsx`)
- `src/components` — Components, each in the folder of its subject:
  `components/crop/CropSection.tsx`. Tables, styles and lists of tools are not
  components, and go in `src/lib`
- `src/hooks` — Hooks, `useName.ts`
- `src/lib` — Everything without a page, `kebab-case.ts`. That includes what
  `src/rpc` calls
- `src/rpc` — `contract.ts`, `client.ts`, `handlers.ts` and `server.ts`
- `src/i18n` — The words of the app
- `tests/e2e` — Playwright tests, with their helpers
- `scripts` — What is run by hand

A test stands beside its module: `<module>.ts` and `<module>.spec.ts`. What only
tests use is a `<module>-fixture.ts`. It states laws and checks them over
generated values with fast-check, or over every state where there are few. Await
each `fc.assert`. A user story is a Playwright test, with values from
`generated` of `packages/config`.

Once a folder has more than about fifteen modules, its files go in a folder per
subject, not per kind of file: `lib/crop/crop.ts` and `lib/crop/crop-atoms.ts`,
not `lib/atoms/crop.ts`. A subject has the same name in `lib`, `components` and
`hooks`. Files keep their full name, so that each can be found by it. What
belongs to no subject stays at the top, except in `components`, where all have
one. The same goes for `packages/*/src`.

### Components

- **Small** — A component does one job. One that does more is split, and its
  parts have names that say what each is for
- **Private** — A file exports one component. The parts that only it uses stay in
  the file, not exported, until the file is long. Then they get a file beside it
- **Named states** — In components and hooks, states that exclude each other are
  one value with names (`idle`, `saving`, `saved`, `failed`), not several
  booleans. Props of Astryx keep their names, such as `isDisabled`
- **Few branches** — A choice among more than two is a table or a `switch`, not
  conditions inside each other

The linter refuses a component outside of a folder, a second exported one, a file
of more than 150 lines, and a function with more than 12 ways through it.

### Databases

Every app names and stores things the same way in its database. The tables of
Better Auth are Better Auth's, and come from `packages/app/src/auth/tables.ts`.

- **Tables** — Singular and in `snake_case`, after one row: `drive_entry`. In the
  code the plural, `driveEntries`. Settings of a person are columns of one
  `user_settings`, with `user_id` as its key
- **Ids** — `id`, a text that nobody can guess. A table that only links two
  others has both as its key
- **Never `is_`** — What is stored or sent says when or which, not yes or no: a
  time (`findable_since`, null until then) or a named state
  (`visibility: hidden | findable`)
- **Times** — `integer` with `mode: "timestamp"`, in seconds. `_at` for what
  happened, `_since` for what holds from then on. A day is a text,
  `YYYY-MM-DD`, that ends in `_on`. A time on the clock of a place has that
  place's `timezone` beside it
- **Choices** — `text` with an `enum`, never a number
- **People** — `user_id` for whose it is, `<verb>_by` for who did it, as in
  `sent_by`. Both point at `user`
- **References** — Say what happens when the other row goes: `cascade` for what
  has no use without it, `set null` or `no action` otherwise
- **Missing** — `null`, never an empty text. SQLite takes each null of a unique
  index for another value, so a second index covers those rows, as
  `drive_entry_name` does
- **JSON** — `text` with `mode: "json"`, read through a Schema
- **Indexes** — `<table>_<what it finds>`: `drive_entry_deleted`

`src/schema.spec.ts` checks this with `packages/config/src/tables.ts`.
`packages/config/src/migrations.ts` runs the migrations, to check that they make
the tables of the code and keep what is in them. Changing a live table takes a
migration, and a go-ahead.

## Commit Style

- Plain-text capitalized title, no conventional-commit prefix
- Body with labels: `Design:`, `Related:`, `Closes #`
- Keep Markdown lines wrapped at 80 columns and run `nix fmt` before shipping
- Bot PRs: the reviewer takes the lead — the bot author never acts on
  review comments, so apply the verdict at review time (merge clean PRs,
  fix or close broken ones) instead of commenting and waiting.

## Protect `main`

- Require 1 approving review
- Require linear history (no merge commits)
- Require signed commits
- Squash+rebase merge only

_Never delete `pnpm-lock.yaml` — use `--no-frozen-lockfile` if needed_

## Environment

This repository ships a `.envrc` for direnv. Run `direnv allow` once after
cloning; direnv then loads the Nix flake dev shell automatically on every
directory change (`.envrc` runs
`use flake . --accept-flake-config --no-pure-eval`). Without direnv, enter
the same shell manually with `nix develop`.
