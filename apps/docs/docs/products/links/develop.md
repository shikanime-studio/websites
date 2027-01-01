---
position: 2
label: Develop
---

# Develop Links

Run Links on your computer, change it, and deploy it. The code is in
[`apps/links`](https://github.com/shikanime-studio/websites/tree/main/apps/links).

## Before you begin

- [Set up your computer](../../contributing/get-started.md).
- To sign in, run [Accounts](../accounts/develop.md) on port 3101, and
  [register a client](../accounts/guides/register-an-app.md) named `links`.

## Run it

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:3105
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
pnpm build
```

To run it with Accounts and Sorties, as the tests across apps do, use
`node scripts/start-studio.mjs links sorties` in `apps/accounts`. The whole story
is in `apps/accounts/tests/studio/links.spec.ts`.

## Settings

| Name                     | Where                | Purpose                             |
| ------------------------ | -------------------- | ----------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                  |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `links` client of Accounts      |
| `PAGE_LINKS_MOST`        | `vars`, optional     | how many links a page has, 50       |
| `PAGE_SORTIE_KNOWN_FOR`  | `vars`, optional     | how long what Sorties said is shown |
| `VITE_SITE`              | build, optional      | the address of the site             |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of Accounts             |
| `VITE_SORTIES_SITE`      | build, optional      | the address of Sorties              |

## Add a mark

A link shows the mark of its service. The marks are in
`src/lib/service-marks.ts`, and which site has which in
`src/lib/links/service-of.ts`. Any other site has a globe.

## Bring something from another app

`SortieLinks` of `packages/links-sdk` shows a sortie on someone's page from the
server of another app, with the permission `links.sorties.show` that the person
gives once. Sorties does it from the page of a sortie. Someone who never came to
Links gets the account there that signing in would have made.

`src/lib/links/sorties-server.ts` answers it at `/rpc/sorties`.

## Choose a handle

Accounts keeps the handles. The page of Links asks it directly at
`/rpc/own-handle`, with the cookies of Accounts, as every app does for the news.
It sends the email address of who is signed in to Links, and Accounts refuses
when it knows someone else in that browser.

## Source map

| Path                       | What it holds                             |
| -------------------------- | ----------------------------------------- |
| `packages/links-sdk`       | the requests, as schemas                  |
| `src/lib/links/links.ts`   | adds, changes, moves and removes links    |
| `src/lib/links/page.ts`    | whose page it is, for them and for others |
| `src/lib/links/sorties.ts` | what is asked of Sorties, and kept        |
| `src/lib/qr-code/`         | the QR code, and its picture              |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/lib/profiles.ts`      | the pages that are written here           |
| `src/components/own-page/` | one's own page, and its windows           |
| `src/components/profile/`  | the page that others see                  |

## Deploy

Merging to `main` applies its new migrations, and then deploys it: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).
