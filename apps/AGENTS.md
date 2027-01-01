
# Apps

For every folder in `apps`. Read the `AGENTS.md` of the root first, and the one
of the app after this.

## Before you change an app

1. Read `apps/<app>/AGENTS.md`.
2. Find the file in "Source map" of `apps/docs/docs/products/<app>/develop.md`.
   Fade's is in `source-map.md` beside it.
3. Read "Known pitfalls" there, if it has that part.

## Rules for all apps

- An app never imports another app. It asks it through `packages/<app>-sdk`.
- Local first: show what is on the device, then ask the server. An app opens
  without a connection.
- What a second app needs moves to a package. Do not copy it.
- The header, the settings page, the sign-in and the legal pages come from
  `packages/foundation`. Change them there, not in one app.
- A page is hidden from search engines, unless its route uses `publicPage`.
- Set up a new app from `packages/config` and `packages/foundation`. Give it a
  port in `packages/design/src/ports.ts`, a `README.md` and an `AGENTS.md`.

## Start one

```sh
pnpm -C apps/<app> db:migrate:local   # only with a migrations folder
pnpm -C apps/<app> dev
```

To sign in, Accounts has to run too, and the app needs `BETTER_AUTH_SECRET` and
`ACCOUNTS_CLIENT_SECRET` in its `.dev.vars`. The browser tests do without:
prefer them to look at a page behind the sign-in.

## Where a file goes

- `src/routes` — One file per address. Pages below another go in its folder
  (`settings/profile.tsx`, not `settings.profile.tsx`)
- `src/components` — Components, each in the folder of its subject:
  `components/crop/CropSection.tsx`. Tables, styles and lists of tools are not
  components, and go in `src/lib`
- `src/hooks` — Hooks, `useName.ts`
- `src/lib` — Everything without a page, `kebab-case.ts`. That includes what
  `src/rpc` calls
- `src/rpc` — How the app answers its SDK: `handlers.ts` does the work,
  `server.ts` answers a request, and `client.ts` is how its own pages ask
- `src/platform.ts` — All that Cloudflare gives the app. Not every app
  has it yet: see "Where an app runs" in
  [add-setting](../.agents/skills/add-setting/SKILL.md)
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

## Every app also has

- `guide` — For who uses it. The app shows it. Not in Docs, Hakurei and `www`
- `apps/docs/docs/products/<app>` — For who builds it, in the shape that
  `apps/docs/docs/contributing/documentation.md` gives
- `wrangler.jsonc` — What Cloudflare gives it. Cloudflare builds each app from
  the branch `release-unstable`, which follows `main` every two hours once the
  checks passed, and applies the migrations before it deploys
- The terms, the privacy page and the legal notice are in
  `packages/foundation/src/legal/texts`, in every language. A change to what an
  app keeps about people, for how long, or who else gets it also changes the
  privacy page, and its date
