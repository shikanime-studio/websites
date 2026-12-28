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
tests do without. For the drive they make an account with a password, which only
works in development. Elsewhere they put files in the local database, and answer
for the API when they send some.

## Settings

| Name                     | Where                | Purpose                                       |
| ------------------------ | -------------------- | --------------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars` | signs the sessions                            |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars` | the `transfert` client of the Accounts Center |
| `DRIVE_OWNERS`           | secret / `.dev.vars` | who has a drive: addresses, apart by commas   |
| `VITE_SITE`              | build, optional      | the address of the site                       |
| `VITE_ACCOUNTS_SITE`     | build, optional      | the address of the Accounts Center            |
| `VITE_FADE_SITE`         | build, optional      | the address of Fade, which may use the drive  |

The limits of a transfer are constants in `packages/app/src/access/transfer.ts`,
and that of the drive is in `src/lib/drive/drive-server.ts`. Without
`DRIVE_OWNERS`, nobody has a drive.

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

### For the studio's other apps

An app sends in someone's name with an access token of Accounts, meant for
Transfert and with the scope `transfert.send`. The contract is
`@shikanime-studio/app/access/sending`.

| Request under `/api/sending/transfers` | What it does                         |
| -------------------------------------- | ------------------------------------ |
| `POST /`                               | takes a title and the files' names and sizes, answers the id and when it ends |
| `PUT /:id/:n`                          | the content of file `n`              |
| `DELETE /:id`                          | deletes the files                    |

An app reaches only the transfers that it opened, for the person who allowed it.
Any other one is answered like one that does not exist.

### The drive

Only for people in `DRIVE_OWNERS`, and only for their own files. Everyone else
gets 403, and someone else's file is answered like one that does not exist.
The page and programs use it through `layerDrive` of
`@shikanime-studio/vfs/drive`, which holds the contract too.

| Request under `/api/drive`     | What it does                               |
| ------------------------------ | ------------------------------------------ |
| `GET /usage`                   | bytes used, and the limit                  |
| `GET /folders/:id`             | what a folder holds. The top one is `root` |
| `POST /folders/:id`            | makes a folder in it                       |
| `GET /entries/:id`             | one file or folder                         |
| `DELETE /entries/:id`          | deletes it, with all it holds              |
| `GET /entries/:id/content`     | the content, or `offset` and `length` of it |
| `GET /entries/:id/file`        | the same for a browser. `Range`, `?preview` |
| `POST /uploads`                | begins a new file, or a new content of one |
| `PUT /uploads/:id/:part`       | 8 MiB of it, or what is left               |
| `POST /uploads/:id`            | puts it in place                           |
| `DELETE /uploads/:id`          | gives it up                                |
| `POST /links`                  | copies up to 50 files behind a link        |

## Where things are

| Path                      | What it holds                                     |
| ------------------------- | ------------------------------------------------- |
| `src/rpc/contract.ts`     | the API as schemas, for the page and the server   |
| `src/rpc/handlers.ts` | what each request does                            |
| `src/routes/api/t/$.ts`   | sending and receiving file contents               |
| `src/lib/file-headers.ts` | the headers a file is sent with                   |
| `src/lib/byte-range.ts`   | reading a `Range` header                          |
| `src/lib/transfer-id.ts`  | finding the files behind a link                   |
| `src/lib/waiting/`        | files that wait on the device, and sending them   |
| `src/lib/phase.ts`        | the steps of sending: idle, uploading, done, error |
| `src/i18n/messages.ts`    | the texts in English, French and Japanese         |
| `src/lib/drive/drive-server.ts` | who may use the drive, and its requests           |
| `src/lib/drive/drive-store.ts`  | the files of the drive, in D1 and R2              |
| `src/lib/drive/drive-link.ts`   | links to files of the drive                       |
| `src/lib/transfer-store.ts` | room for the files of a new link                |
| `src/lib/drive/drive-atoms.ts`  | what the drive page shows, through the `Vfs`      |
| `src/lib/sending/`        | what the studio's other apps may ask              |
| `src/lib/zip.ts`          | the zip of a transfer, made while it is sent      |
| `src/schema.ts`           | the tables                                        |

## Traps

- `POST /api/transfers` answers 409 with a reason for what can't be sent. Any
  other failure counts as no answer, and the page tries again later.
- The outbox gives a change 15 seconds. Files take longer, so here each request
  has a time that goes by its size: see `src/lib/waiting/outbox.ts`.
- An id comes from the address. Compare it with `inTransfer`, never with `LIKE`.
- The page and the previews come from the same address as other people's files.
  Send files only with the headers of `file-headers.ts`.
- The limit of 100 MiB for a whole transfer is checked by the page. The server
  checks 100 MiB for each file, 50 files, and the quota.
- Every statement of `drive-store.ts` names the owner. Keep it so: ids come from
  the address.
- The tests of the drive run it on a local D1 and R2, and take about 25 seconds.
- D1 takes 100 values in a statement, so rows are added eight at a time.
- The zip is streamed and does not compress: a Worker has 128 MB of memory, and
  photos do not get smaller.

## Deploy

Merging to `main` does **not** deploy it. After a merge, in `apps/transfert`:

```sh
pnpm db:migrate:remote         # only when there is a new migration
pnpm build && pnpm run deploy
```
