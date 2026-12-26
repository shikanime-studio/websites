---
sidebar_position: 2
sidebar_label: Technical
---

# Transfert: technical

The code is in
[`apps/transfert`](https://github.com/shikanime-studio/websites/tree/main/apps/transfert).

## Stack

| Layer     | Choice                                                        |
| --------- | ------------------------------------------------------------- |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind |
| Previews  | `@shikanime-studio/preview`, shared with Fade                 |
| API       | Effect `HttpApi`, and plain routes for file contents          |
| Data      | D1 through Drizzle, R2 for the files                          |
| Sign-in   | better-auth, with the Accounts Center                         |

## Commands

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:5173
pnpm check && pnpm lint && pnpm test
pnpm test:e2e                # fills the local D1 and R2, then runs Playwright
pnpm build
```

Signing in needs the Accounts app on port 3101 and a client named `transfert` in
its database: see [Accounts](../accounts/technical#register-an-app). The browser
tests do without: they put files in the local database, and answer for the API
when they send some.

## Settings

| Name                     | Where                | Purpose                                       |
| ------------------------ | -------------------- | --------------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                            |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `transfert` client of the Accounts Center |
| `VITE_SITE`              | build, optional      | the address of the site                       |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center            |

The limits are constants in `src/lib/transfert.ts`.

## API

| Request                         | Who       | What it does                       |
| ------------------------------- | --------- | ---------------------------------- |
| `GET /api/session`              | anyone    | who is signed in, or `null`        |
| `POST /api/transfers`           | signed in | reserves the files, answers the link |
| `GET /api/transfers`            | signed in | your live files                    |
| `GET /api/transfers/:id/meta`   | the link  | names and sizes                    |
| `POST /api/transfers/mark-seen` | signed in | clears the "new" marks             |
| `DELETE /api/transfers/:id`     | its owner | deletes the files                  |
| `POST /api/t/:id/:n`            | its owner | the content of file `n`            |
| `GET /api/t/:id/:n`             | the link  | one file. Takes `Range`            |
| `GET /api/t/:id`                | the link  | all the files, as a zip            |

`?preview` on a file shows it on the page instead of saving it, and is not
counted as a download.

## Where things are

| Path                      | What it holds                                     |
| ------------------------- | ------------------------------------------------- |
| `src/lib/contract.ts`     | the API as schemas, for the page and the server   |
| `src/lib/api-handlers.ts` | what each request does                            |
| `src/routes/api/t/$.ts`   | sending and receiving file contents               |
| `src/lib/file-headers.ts` | the headers a file is sent with                   |
| `src/lib/byte-range.ts`   | reading a `Range` header                          |
| `src/lib/transfer-id.ts`  | finding the files behind a link                   |
| `src/lib/phase.ts`        | the steps of sending: idle, uploading, done, error |
| `src/schema.ts`           | the tables                                        |

## Traps

- An id comes from the address. Compare it with `inTransfer`, never with `LIKE`.
- The page and the previews come from the same address as other people's files.
  Send files only with the headers of `file-headers.ts`.
- The limit of 100 MiB for a whole transfer is checked by the page. The server
  checks 100 MiB for each file, 50 files, and the quota.
- The zip is made in memory, so larger transfers would need it to be streamed.
- Two files with the same name in one transfer become one in the zip.

## Deploy

Merging to `main` does **not** deploy it. After a merge, in `apps/transfert`:

```sh
pnpm db:migrate --remote       # only when there is a new migration
pnpm build && pnpm run deploy
```
