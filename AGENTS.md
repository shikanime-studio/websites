# Websites

Shikanime Studio web properties (public sites + apps), managed as a pnpm
workspace monorepo.

**Language:** TypeScript

## Start here

A merge to `main` goes live by itself, within about two hours, for the apps that
Cloudflare builds. A merged migration changes the live database.

1. Start from the newest `main`:

   ```sh
   git fetch origin
   git switch -c fix/<short-name> origin/main
   ```

   The name starts with `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, `ci/`,
   `build/`, `perf/` or `chore/`, in small letters. GitHub refuses others.
   Without a network, start from what you have, and name that commit.

2. Get the tools with `direnv allow`, once, or with
   `nix develop --accept-flake-config --no-pure-eval`. When one tool is still
   missing, borrow it: `nix shell nixpkgs#<tool> -c <command>`.

3. Install the packages with `pnpm install`, at the root.

4. Read the `README.md` of the app or package, and the sections below that
   [Find the rule](#find-the-rule) names for your change. You don't need all.

5. Look before you write. Search the name with `git grep -n "<name>"`, read the
   whole file, then the closest file that does the same job, and copy its shape.

6. Change only what the task asks for. One pull request has one subject.

7. Run [Check](#check). Then read your own `git diff` once more.

8. Open the pull request, and stop there. A person decides on the merge.

**When you are not sure:**

- Never make up a name, an option, a version or a path. Look it up in this
  repository or in the documentation of the tool. If you can't find it, say so.
- The same check fails twice for the same reason: stop. Report the command, its
  last lines and what you tried.
- The files don't look as the task or this file says: trust the files, and say
  what differs.
- Write only what you ran and saw. "Not checked" is a good answer.

## Find the rule

| Your change | Read below |
| --- | --- |
| a new file, or where one goes | [Inside an app](#inside-an-app) |
| a component or a page | [Components](#components), [Nothing jumps](#nothing-jumps), [What the screen says](#what-the-screen-says) |
| a link, a tab, a filter, a window | [What the address says](#what-the-address-says) |
| data from a server, a form or a file | [What comes in](#what-comes-in) |
| an error, or words for one | [What goes wrong](#what-goes-wrong) |
| a limit, a time, a size | [What an app decides](#what-an-app-decides) |
| an address, a key, a variable | [Settings and secrets](#settings-and-secrets) |
| a table or a column | [Databases](#databases) |
| something that two apps need | [Packages](#packages) |
| a call between apps | [The SDK of an app](#the-sdk-of-an-app) |
| a test | [Test helpers](#test-helpers) |

What people notice also needs a note on the page "News": follow
`.claude/skills/whats-new/SKILL.md`.

## Check

Run these for each workspace that you changed, such as `links` or `design`:

```sh
pnpm --filter @shikanime-studio/<name> run check   # types
pnpm --filter @shikanime-studio/<name> run lint
pnpm --filter @shikanime-studio/<name> run test
nix fmt               # run it again: the second run changes nothing
```

- After a change in `packages/`, run the first three for who uses it too:
  `pnpm --filter '...@shikanime-studio/<name>' run check`.
- `eslint` refuses something: change the code. Never switch a rule off.
- For a change on the screen, start the app with `pnpm dev` in its folder, and
  look at the page at the width of a phone and of a computer.
- For a change that a person can click through, also run `test:e2e` of that app.
  Don't count on GitHub to run it.

## Commit and pull request

```text
Say what changes, capitalized, at most 72 characters

Why it was needed, and what someone would not see in the diff. Lines of at
most 80 characters.

Related: #12
```

- Commit with `git commit -s`. It adds the `Signed-off-by` line, and the Git
  hook refuses a commit without it. No `feat:` or `fix:` before the title. An
  agent adds one `Co-authored-by` line below it, with its own name, and what else
  its tool asks for.
- A hook refuses the commit: fix what it names. Never use `--no-verify`.
- Push with `git push -u origin HEAD`, then `gh pr create --base main`. The
  title is the commit's. The body says why, what changes, what restarts or moves
  when it's merged, and which checks you ran.
- A draft skips nearly all checks. Mark it ready before you trust a green result.
- `main` needs green checks, an approval, no open conversation, and a branch
  level with `main`. There is no merge queue.
- A bot never answers comments. When you review its pull request, give the verdict
  at once: approve a clean one, and fix or close a broken one.

## Ask first

Do none of these without a clear yes in this task:

- Merge, push to `main`, force-push to a branch that isn't yours, or go around a
  required check.
- Delete data, or something that only looks unused. It may be kept on purpose.
- Run anything against the live site or database: `deploy`, `db:migrate:remote`,
  `pnpm alchemy deploy`.
- Add a dependency, or a plan to the roadmap.
- Change what an app keeps about people, or who gets it. The privacy page and its
  date change with it.

## Never

- Commit a secret, or print one, not even a part of it.
- Delete `pnpm-lock.yaml`. Use `pnpm install --no-frozen-lockfile` if it must
  change.
- Edit a generated file: `*.gen.ts`, `worker-configuration.d.ts`, or a migration
  that is already on `main`. Add a new migration with `db:generate`.
- Put a name, an email address, a message or a password in an address or a log.
- Weaken or skip a test to make it pass.

## Structure

- `apps/*` — One deployable app per folder. A change to an app also updates its
  README, its guide for who uses it in `apps/<app>/guide`, and its technical
  pages in `apps/docs/docs/products/<app>`, in the shape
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
  - `boites` — Keeps people's files, for its page and the other apps
    (`https://boites.shikanime.studio`)
  - `support` — Where people say what they think of the apps. Not live yet
    (`https://support.shikanime.studio`)
  - `transfert` — Sends files with a link that expires
    (`https://transfert.shikanime.studio`)
- The terms, the privacy page and the legal notice of all apps are in
  `packages/foundation/src/legal/texts`, in three languages. Every app shows
  them at `/legal/<page>`, and a changed text once that app is published again.
  A change to what an app keeps about people, for how long, or who else gets it
  also updates the privacy page, and its date
- What people notice in an app is also told on its page "News", in the
  same pull request: a note in plain words, in three languages, with a picture,
  and a roadmap without what is out. Follow the skill in
  `.claude/skills/whats-new/SKILL.md`. What only developers see is not told
- `packages/*` — What apps share. Set up a new app from `packages/config`
  (build, lint, types, tests) and `packages/foundation` (sign-in, header,
  settings, page root), and change it there, not in one app. How apps call each
  other is in `packages/sdk`, and what each of them answers is in an SDK of its
  own, `packages/<app>-sdk`
- Every app is local first: it installs, opens without a connection, and shows
  what is on the device before it asks the server (`packages/offline`, and "The
  device first" in `packages/foundation/README.md`)
- A page is hidden from search engines unless its route uses `publicPage`. Keep
  what belongs to someone, or opens with a link, that way ("Found by search
  engines" in `packages/foundation/README.md`)
- Every workspace has the same scripts for the same things (`dev`, `check`,
  `lint`, `test`, `test:e2e`, `build`), its versions from a named catalog, and a
  `README.md` that says how to run it
- Each app has its own `wrangler.jsonc` and deploys to Cloudflare via Wrangler:
  Cloudflare builds and deploys it from `live`, which follows `main` every two
  hours (`.github/workflows/live.yaml`).
  `alchemy.run.ts` sets up these builds and the databases. The build applies the
  migrations of the commit to the live database, and then deploys
- Workers talk in Effect RPC, a web worker with its page as one Cloudflare Worker
  with another: a contract of schemas (`RpcGroup`) that both sides take their
  types from, never a `postMessage` of its own

### Inside an app

- `src/routes` — One file per address. Pages below another go in
  its folder (`settings/profile.tsx`, not `settings.profile.tsx`)
- `src/components` — Components, each in the folder of its subject:
  `components/crop/CropSection.tsx`. Tables, styles and lists of tools are not
  components, and go in `src/lib`
- `src/hooks` — Hooks, `useName.ts`
- `src/lib` — Everything without a page, `kebab-case.ts`. That includes what
  `src/rpc` calls
- `src/rpc` — How the app answers its SDK: `handlers.ts` does the work,
  `server.ts` answers a request, and `client.ts` is how its own pages ask
- `src/i18n` — The words of the app
- `src/testings` — What only the tests in `src` use, and several of them share:
  a database, people, tokens
- `tests/e2e` — Playwright tests. What they share is in `tests/testings`
- `scripts` — What is run by hand

A test stands beside its module: `<module>.ts` and `<module>.spec.ts`. It states
laws and checks them over generated values with fast-check, or over every state
where there are few. Await each `fc.assert`. A user story is a Playwright test,
with values from `generated` of `packages/config`.

Once a folder has more than about fifteen modules, its files go in a folder per
subject, not per kind of file: `lib/crop/crop.ts` and `lib/crop/crop-atoms.ts`,
not `lib/atoms/crop.ts`. A subject has the same name in `lib`, `components` and
`hooks`. Files keep their full name, so that each can be found by it. What
belongs to no subject stays at the top, except in `components`, where all have
one. The same goes for `packages/*/src`.

### Test helpers

What several tests need is written once, in a `testings` folder: `src/testings`
for the tests beside the code, `tests/testings` for those of Playwright. A
module there is named after what it gives (`people.ts`, `tokens.ts`). What a
second workspace needs goes to `src/testings` of `packages/config`, with an entry
of its own: `databaseInMemory`, `changeRows`. What one test needs stays in it.

Older helpers are a `<module>-fixture.ts` beside their module, until their
workspace is brought in line.

### Small functions

A function does one thing, and reads as a list of what it does. A part that can
be named is a function of its own, before it needs a comment.

- **Composed** — Small functions that take values and give values, put together
  with `pipe`, `map` and `Effect.gen`. What changes something, asks a server or
  a clock is at the edge, and the rest only computes
- **Named for what it gives** — `noticeOf(news)`, `listening(app, people)`. Who
  reads the caller does not have to open it
- **In the file** — A part that only one function uses stands above it, not
  exported. What a component decides goes in a hook of its own, and what it
  shows in smaller components
- **Tests too** — A property says its law in a few lines: the steps, the model
  and what is compared have names

`smallFunctionsLint` refuses a function of more than 50 lines, outside of tests.
A workspace adds it once it follows. `apps/accounts` is the example.

### Components

- **Small** — A component does one job. One that does more is split, and its
  parts have names that say what each is for
- **Private** — A file exports one component. The parts that only it uses stay in
  the file, not exported, until the file is long. Then they get a file beside it
- **Named states** — In components and hooks, states that exclude each other are
  one value with names (`idle`, `saving`, `saved`, `failed`), not several
  booleans. Props of Astryx keep their names, such as `isDisabled`
- **Marked when it leaves** — A button or link that leaves the app is a
  `StudioLeavingButton` or `StudioLeavingLink`, or has `StudioLeaving` in it
- **Shared** — What a second app needs goes to `packages/design`, and gets an
  example and a page in the design system of the docs
  (`apps/docs/docs/design/contribute.md`). An app does not draw its own copy of
  what is there
- **Few branches** — A choice among more than two is a table or a `switch`, not
  conditions inside each other

The linter refuses a component outside of a folder, a second exported one, a file
of more than 150 lines, and a function with more than 12 ways through it.

### What comes in

Data from outside is parsed once, where it comes in, into a type that says all
that was learned. From there on nobody checks it again. See
[Parse, don't validate](https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/).

- **Outside** — A network, a store, a file, a worker, an address, a form, the
  environment. Also our own servers and other apps
- **Schema** — `Schema.decodeUnknownEffect` reads it, and the type is taken from
  the schema (`typeof Photo.Type`), not written a second time
- **Precise** — The type leaves out what cannot be. A text with a meaning is a
  brand (`DriveId`), a list that is never empty is a `Schema.NonEmptyArray`, and
  states that exclude each other are a union with a `_tag`
- **No checks on the way** — A function takes the precise type. It does not take
  a `string` and look whether it is right, and there is no `isValid` that returns
  a boolean and forgets what it saw
- **No way around** — No `as`, no `any`, no `!` on what came in

### What the address says

What someone looks at is in the address of the page. A refresh, the back button
and a link sent to someone else then show the same.

- **Path and search** — The path says which thing it is, and the search how it is
  looked at: what is open over it, a tab, a filter, a search, an order, a week.
  `new`, `open` and the like say what is done, and their value with what:
  `?new=folder`, `?rename=<id>`
- **Opened or changed** — What opens over the page adds to the history, so that
  going back closes it: `useWindowInAddress`. Another tab or filter takes the
  place of the one before: `useViewInAddress`. Both are in
  `packages/design/src/router`
- **Read once** — The route reads it with a Schema, in `validateSearch`, from
  `orNothing` and `text` of `packages/foundation/src/address.ts`. What does not
  fit, or is gone by now, is left out, and the page still opens. The usual view
  is not written
- **Ids, not names** — Servers write addresses down, and people send them on. So
  an app never writes in them the name of a person or a file, an email address,
  a message or a password. What is private and has to outlive a refresh goes in
  the state of the history entry, as in `usePeopleSearch` of Accounts
- **What is typed** — A search is in the address, with `useTypedText` of
  `packages/design` for its field, unless it looks for people
- **Not in it** — A draft, an open menu, what is loading, a choice that stays (a
  setting), and the question before something is deleted

### Settings and secrets

What an app is told where it runs is read through the `Config` of Effect, once,
and checked there:

- **`src/lib/config.ts`** — What the build knows, from `import.meta.env`: the
  addresses of the apps, with `siteConfig`
- **`src/lib/secrets.ts`** — What only the Worker knows, from `env`. A secret is
  a `Redacted`, so that no log shows it, and is opened only where it is used
- **When it is needed** — A secret is a `Setting`, an Effect: a missing one fails
  what needs it, with its name, and not the start of the Worker
- **What is bound** — A database, a bucket or a limiter is no setting, and comes
  from `env` as it is

Lint refuses `import.meta.env.VITE_…`, `env.…_SECRET` and `process.env`
elsewhere. The pages of Links and of shikanime.studio have no Effect, and leave
it out to stay small.

### What an app decides

No function has a number, a time or an address in it that someone could want
otherwise. It takes it as an option, and who calls it hands on what was decided
in one place. Which place depends on who decides:

| Who decides                         | Where it stands                                                         |
| ----------------------------------- | ----------------------------------------------------------------------- |
| the person                          | their settings, with a usual value (`user_settings`, or on the device)   |
| the studio, for a plan or at once   | a flag: `packages/flags`, with its limits                               |
| the app: a limit, a time, a length  | `src/lib/policy.ts`, one `Config` for each subject                      |
| where it runs                       | `src/lib/config.ts` and `src/lib/secrets.ts`, as above                  |
| nobody ahead of time, or it grows   | a table of the database                                                 |

- **With a schema** — `Settings.amount`, `Settings.size` and `Settings.span` of
  `packages/std` read it, or a schema of its own. A wrong one is a defect with
  its name, and never the usual value in silence
- **At the edge** — `src/rpc` reads the policy with `Settings.decided(env)`, and
  gives each function what it needs of it:
  `openTicket(db, written, { now, keptFor, mostOpened })`. Below it nobody reads
  a policy, so a test hands in generated ones
- **A package** — Takes options and decides nothing for the app. What has a
  usual value says so in its options
- **Facts stay** — What nobody can choose is a named constant beside its use: a
  number of a file format, the radius of the earth, what a contract allows

`choicesLint` refuses a time, a size that is worked out and a number of rows
where they are used. A workspace adds it once it follows. `apps/support` is the
example.

### Nothing jumps

What is on the screen keeps its place, while a page loads and when something is
pressed. A person may be reading it, or have a finger over it.

- **Room beforehand** — What comes later has its room from the start: a picture
  its `width` and `height`, a list an outline as tall as its rows, a name in the
  header a fixed width
- **From the top** — A page hangs from the top, not in the middle of the screen,
  where its title would move with all that comes in below
- **Together** — Parts below each other that come from several answers appear at
  once. What stands under a list of unknown length waits for it
- **Below, or over** — What a press brings appears below what was pressed, as an
  error does with `intoView` of `packages/foundation`, or lies over the page. A
  bar for what is chosen has its place before anything is
- **The same twice** — A copy on the device and the answer of the server show
  alike, so nothing that is shown is made up anew for each answer

`testOnPhones` checks each page that it is given, on a phone and a computer, with
late answers. `expectSteady` of `packages/config/src/steady-page.ts` does so for
pages behind a sign-in.

### What the screen says

A page has its titles, its labels and what belongs to the person. A line that
explains it is left out, unless it is one of a few kinds.

- **Left out** — What the title, the label or a picture says already, what
  someone finds out by pressing, how to use a gesture, and how good it is
- **Kept** — What went wrong and what helps, what is lost or sent, who sees it,
  what it costs or downloads, why something is grey, and what a field takes
- **Unclear without it** — Change the name, the icon or the order first. What a
  tool is for goes behind its "?" (`StudioExplain`) or in the guide
- **Everywhere** — "Words on the screen" in the design system of the docs
  (`apps/docs/docs/design/patterns/words.md`) has examples

### What goes wrong

Whoever is in front of the page learns what went wrong and what helps. So an
error keeps its type from where it happens to the words on the screen.

- **Typed** — An error is a `Schema.TaggedError`, one for each thing that went
  wrong in its own way, in the type of the effect and in the `error` of its call.
  What can't happen unless the code is wrong is a defect: `Effect.orDie`
- **Words for each** — A feature has one `Match.typeTags<Refusal, string>()` with
  the words for all its errors, so a new one without words does not compile. What
  every call can meet (no connection, no answer, signed out, too fast) has its
  words in `packages/foundation`. `useFailure` and `FailureText` take both
- **What helps** — The words say what to do next: wait, sign in, choose another
  name. Only a defect is just "something went wrong", and it is logged with its
  cause
- **Nothing dropped** — No `catch(() => {})`, and no `[]` or `null` in place of
  an error. What may fail without anyone minding is
  `Effect.ignore({ log: true })`
- **Found again** — A Worker has `telemetry` of its `src/lib/telemetry.ts` in the
  layer of what answers. A defect is then logged by itself, and the rest with
  `Effect.logError` or `Effect.logWarning`: words of ours first, then the error.
  Never the name of a person, a file or a plan. Its pages tell of what breaks in
  them at `/api/failures`. See `packages/telemetry`

`useChange` of Accounts is the example. `failureLint` refuses a failure that is
caught and not looked at. A workspace adds it once it follows.

### Packages

A package feels native where it is used, as if the makers of that tool had
written it. One that is used in several places has an entry for each, named after
the tool, and nothing of one tool is in the entry of another.

| Used in                                    | Looks like                                                                               | Entry                      |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- | -------------------------- |
| our own code                               | the packages of Effect, as below. `packages/plugins` is the example                      | `.`, or one by name        |
| `vite.config.ts`                           | a Vite plugin: a function with one object of options, whose plugins have a `name`        | `./vite`                   |
| `eslint.config.ts`                         | flat config: an object, or a function that takes more of them                            | `./eslint`                 |
| `vitest.config.ts`, `playwright.config.ts` | what `defineConfig` of that tool takes                                                   | `./vitest`, `./playwright` |
| a page                                     | React and Astryx: components, `use…` hooks, props with their names, `ReactNode` children | `.`, or one by name        |
| a service worker                           | the platform: events, `Request` and `Response`, and no library to download               | what registers it          |

What only computes behind such an entry still follows the rules for our own
code. Those are:

- **Modules** — A module is one concept. `index.ts` exports each under its name,
  `export * as OpenList from "./open-list"`, and nothing else. It is used as
  `OpenList.make`, and its type is `OpenList.OpenList`
- **Names** — A name does not repeat its module: `Runner.State`, not
  `RunnerState`. The usual ones are `make`, `layer` or `layerMemory` for one of
  several, `isRunner`, and `fromX` and `toX`
- **Private** — A module that others may use has nothing else in it. The rest of
  the package is in `src/internal`, in a folder per subject
- **Services** — `class Vfs extends Context.Service<Vfs, {…}>()(id)`, with the
  path as its id: `@shikanime-studio/vfs/Vfs`. `make` and `layer` stand beside the
  class, not on it. What a service needs is in its layer, not in arguments that
  are passed along
- **Functions** — What waits, fails or changes something returns an `Effect`,
  from `Effect.fn("Vfs.read")`, or `Effect.fnUntraced` where it runs often. What
  only computes is a plain function. More than two arguments are one object
- **Errors** — `Schema.TaggedError`, one for each thing that a caller can do
  something about. They are in the type of the function
- **Missing** — What a search may not find is an `Option`. `null` is only in what
  is stored or sent
- **Resources** — `Effect.acquireRelease` and a scope, not a `close` that someone
  has to remember. Values over time are a `Stream`
- **Promises** — They come in through `Effect.tryPromise`, and `Effect.run…` is
  for apps. Only what another tool calls gives it what it wants: a Vite plugin,
  a service worker, a React component
- **Comments** — Each export says in a sentence what it is for

`packageLint` checks what it can of this, in packages for our own code.

A general helper is Effect's or the platform's. One that neither has goes in
`packages/std` once two workspaces need it, and stays where it is used until
then.

### The SDK of an app

What an app answers is in `packages/<app>-sdk`, so that nobody writes a contract
a second time, or imports an app to call it. All have the same shape:

- **`./contract`** — What the pages of the app ask its server, as one group with
  the name of the app: `ReiyaRpcs`
- **`./<subject>`** — What other apps may ask, one entry for each subject. It has
  the schemas, the errors, the calls (`ConventionRpcs`), and a service with a
  `layer` that takes the `site` to ask: `Conventions`
- **Less for others** — Another app is published on another day. Its entry has
  the fields that others need, and the page's contract spreads them and adds its
  own
- **Below the apps** — An SDK imports Effect, `packages/std`, `packages/sdk`,
  the SDKs of other apps, `packages/vfs` for files, `packages/email` for its
  addresses, and the lists of languages and ports of `packages/design`.
  It has no React, no database, no words for people, and nothing of an app or of
  `packages/foundation`
- **How it is answered** — Stays in the app, in `src/rpc`

`packages/reiya-sdk` is the example.

### Databases

Every app names and stores things the same way in its database. The tables of
Better Auth are Better Auth's, and come from
`packages/foundation/src/auth/tables.ts`.

- **Tables** — Singular and in `snake_case`, after one row: `drive_entry`. In the
  code the plural, `driveEntries`. Settings of a person are columns of one
  `user_settings`, with `user_id` as its key
- **Ids** — `id`, a text that nobody can guess. A table that only links two
  others has both as its key
- **Never `is_`** — Nor `has_` or `can_`. What is stored or sent says when or
  which, not yes or no: a time (`findable_since`, null until then) or a named
  state (`visibility: hidden | findable`)
- **Times** — `integer` with `mode: "timestamp"`, in seconds. `_at` for what
  happened, `_since` for what holds from then on. A day is a text,
  `YYYY-MM-DD`, that ends in `_on`. A time on the clock of a place is a
  text that ends in `_local`, with that place's `timezone` beside it
- **Choices** — `text` with an `enum`, never a number
- **Names** — A name says what it holds to who never saw the code. It says whose
  id it is when another service made it (`google_event_id`), the unit of a
  measure (`size_bytes`, `duration_minutes`), `_count` for how many, and `_url`
  for an address. No `type`, `data` or `related_id`
- **People** — `user_id` for whose it is, `<verb>_by` for who did it, as in
  `sent_by`. Both point at `user`
- **References** — End in `_id`, or in `_by` for a person. Say what happens when
  the other row goes: `cascade` for what has no use without it, `set null` or
  `no action` otherwise
- **Missing** — `null`, never an empty text. SQLite takes each null of a unique
  index for another value, so a second index covers those rows, as
  `drive_entry_name` does
- **JSON** — `text` with `mode: "json"`, read through a Schema
- **Indexes** — `<table>_<what it finds>`: `drive_entry_deleted`

`src/schema.spec.ts` checks this with `packages/config/src/tables.ts`.
`packages/config/src/migrations.ts` runs the migrations, to check that they make
the tables of the code and keep what is in them. Merging a migration changes the
live database: the merge is the go-ahead.

## Learn more

- [Make a change](https://docs.shikanime.studio/contributing), with where to edit
- [Development lifecycle](https://docs.shikanime.studio/contributing/lifecycle):
  from an idea to what runs
- [Checks](https://docs.shikanime.studio/contributing/ci): what GitHub runs, and
  when
- [Fix a failed check](https://docs.shikanime.studio/contributing/fix-a-failed-check)
