---
position: 5
label: Develop
---

# Develop Transfert

Run Transfert on your computer, change it, and deploy it. The code is in
[`apps/transfert`](https://github.com/shikanime-studio/websites/tree/main/apps/transfert).

## Before you begin

- [Set up your computer](../../contributing/get-started.md).
- To sign in, run [Accounts](../accounts/develop.md) on port 3101, and
  [register a client](../accounts/guides/register-an-app.md) named `transfert`.

## Run it

```sh
pnpm db:migrate:local
pnpm dev                     # http://localhost:5173
pnpm check && pnpm lint && pnpm test
pnpm test:e2e                # fills the local D1 and R2, then runs Playwright
pnpm build
```

The browser tests don't need Accounts. For the drive they make an account with a
password, which only works in development. Elsewhere they put files in the local
database, and answer for the API when they send some.

## Settings

| Name                     | Where                          | Purpose                                                        |
| ------------------------ | ------------------------------ | -------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars`           | signs the sessions                                             |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars`           | the `transfert` client of Accounts                             |
| `DRIVE_OWNERS`           | secret / `.dev.vars`, optional | who has room in R2: addresses, apart by commas                 |
| `GOOGLE_CLIENT_ID`       | `wrangler.jsonc`               | the client of Google that keeps files in people's Google Drive |
| `GOOGLE_CLIENT_SECRET`   | secret / `.dev.vars`, optional | its secret                                                     |
| `VITE_SITE`              | build, optional                | the address of the site                                        |
| `VITE_ACCOUNTS_SITE`     | build, optional                | the address of Accounts                                        |
| `VITE_BOITES_SITE`       | build, optional                | the address of Boites, whose files people can send             |
| `VITE_FADE_SITE`         | build, optional                | the address of Fade, which may use the drive                   |
| `VITE_SORTIES_SITE`      | build, optional                | the address of Sorties, which may use the folders of projects  |

The limits of one transfer are constants in
`packages/transfert-sdk/src/transfer.ts`. What a person may keep, behind links and
in the drive in R2, comes from their plan: see
[`packages/flags`](https://github.com/shikanime-studio/websites/tree/main/packages/flags).
On your computer everyone has the plan `standard`. How many links someone makes
in a minute is `SENDING_PACE` in `wrangler.jsonc`, and how many passwords are
tried on a link is `PASSWORD_PACE`. Without both settings of
Google, **Connect Google Drive** is greyed out, and only the people in
`DRIVE_OWNERS` have a drive.

### Use Boites

The client `transfert` in Accounts uses Boites, so that people can send files
that they keep there. To change it, run this in `apps/accounts`, which replaces
its redirects and permissions. Without `--local` it changes the live database.
Leave out `--out`, so that Transfert keeps its secret:

```sh
live=https://transfert.shikanime.studio/api/auth/callback
local=http://localhost:5173/api/auth/callback
node scripts/register-client.mjs --id transfert --name Transfert \
  --redirect $live/accounts \
  --redirect $live/accounts-fade-projects \
  --redirect $live/accounts-files \
  --redirect $local/accounts \
  --redirect $local/accounts-fade-projects \
  --redirect $local/accounts-files \
  --uses fade-projects --uses files
```

### Set up Google Drive

In the [Google Cloud console](https://console.cloud.google.com), in the project
of the studio:

1. Under **APIs & Services** > **Library**, enable the **Google Drive API**.
2. Under **Google Auth Platform** > **Data Access**, add the scope
   `https://www.googleapis.com/auth/drive.file`.
3. Under **Audience**, check that the publishing status is **In production**. In
   **Testing**, Google ends each permission after seven days.
4. Under **Clients**, make a client of the type **Web application**, with the
   redirect `https://transfert.shikanime.studio/api/auth/callback/google`.
5. Put the id of the client in `apps/transfert/wrangler.jsonc`. In
   `apps/transfert`, run `pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET`.

## Stack

| Layer     | Choice                                                                   |
| --------- | ------------------------------------------------------------------------ |
| Interface | React 19, TanStack Router and Start, Astryx, StyleX, Tailwind            |
| Previews  | `@shikanime-studio/preview`, shared with Fade                            |
| API       | Effect RPC, and plain routes for file contents                     |
| Data      | D1 through Drizzle, R2 for the files                                     |
| Sign-in   | better-auth, with Accounts                                               |
| Limits    | Cloudflare Flagship and rate limiting, through `@shikanime-studio/flags` |

## Source map

| Path                              | What it holds                                        |
| --------------------------------- | ---------------------------------------------------- |
| `packages/transfert-sdk`          | the API as schemas, for the page and the server      |
| `src/rpc/handlers.ts`             | what each request does                               |
| `src/routes/api/t/$.ts`           | sending and receiving file contents                  |
| `src/lib/emails/`                 | emailing a link, and how that went for each address  |
| `src/lib/links/`                  | what is said of a link, and who may open it          |
| `src/lib/waiting/`                | files that wait on the device, and sending them      |
| `src/lib/boites/picking.ts`       | files that someone keeps in Boites, to send them     |
| `src/lib/phase.ts`                | the steps of sending: idle, chosen, uploading, done  |
| `src/i18n/messages.ts`            | the texts in English, French and Japanese            |
| `src/lib/drive/drive-server.ts`   | who may use the drive, and its requests              |
| `src/lib/drive/drive-store.ts`    | the files of the drive, in D1 and R2 or Google Drive |
| `src/lib/drive/drive-host.ts`     | where someone keeps their files                      |
| `src/lib/drive/google-folders.ts` | the folders in someone's Google Drive                |
| `src/lib/storage/`                | connecting and forgetting a Google Drive             |
| `src/lib/drive/drive-link.ts`     | links to files of the drive                          |
| `src/lib/drive/near-drive.ts`     | what this browser has of a drive                     |
| `src/lib/drive/drive-outbox.ts`   | what waits for a drive, and sending it               |
| `src/lib/projects/`               | who may open the folder of a project                 |
| `src/lib/plan-limits.ts`          | what the plan of someone allows                      |
| `src/lib/transfer-store.ts`       | links and their files, in D1 and R2                  |
| `src/lib/studio-room.ts`          | room for everyone together, in links and drives      |
| `src/lib/usage/uses.ts`           | what someone uses, for the usage page of Accounts    |
| `src/lib/drive/drive-atoms.ts`    | what the drive page shows, through the `Vfs`         |
| `src/lib/requests/`               | asking others for files, and answering               |
| `src/lib/sending/`                | what the studio's other apps may ask                 |
| `src/lib/handover/`               | files that another app left here to be sent          |
| `src/lib/news.ts`                 | what the sender is told of a first download          |
| `src/lib/zip.ts`                  | the zip of a transfer, made while it is sent         |
| `src/schema.ts`                   | the tables                                           |

## Known pitfalls

- `createTransfer` answers `TransferRefused` for what can't be sent. Any other
  failure counts as no answer, and the page tries again later.
- The outbox gives a change 15 seconds. Files take longer, so here each request
  has a time that goes by its size: see `src/lib/waiting/outbox.ts`.
- Every way to the contents of a link has to ask `mayOpen` first.
- The page and the previews come from the same address as other people's files.
  Send files only with the headers of
  `packages/preview/src/file-headers.ts`.
- The limit of 100 MiB for a whole transfer is checked by the page. The server
  checks 100 MiB for each file, 50 files, and the quota.
- Every statement of `drive-store.ts` names the owner. Keep it so: ids come from
  the address.
- The tests of the drive run it on a local D1 and R2, and take about a minute.
  Google Drive is a stand-in, `@shikanime-studio/vfs/testings/google`.
- Someone else's permission never answers `Denied`: when Google refuses, that is
  `Unavailable`, since who asks did nothing wrong.
- D1 takes 100 values in a statement, so rows are added 20 at a time.
- The zip is streamed and does not compress: a Worker has 128 MB of memory, and
  photos do not get smaller.

## Deploy

Merging to `main` does **not** deploy it. After a merge, in `apps/transfert`:

```sh
pnpm db:migrate:remote         # only when there is a new migration
pnpm build && pnpm run deploy
```
