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

The browser tests don't need Accounts. They make an account with a password,
which only works in development. Elsewhere they put files in the local database,
and answer for the API when they send some.

## Settings

| Name                     | Where                          | Purpose                                                        |
| ------------------------ | ------------------------------ | -------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`     | secret / `.dev.vars`           | signs the sessions                                             |
| `ACCOUNTS_CLIENT_SECRET` | secret / `.dev.vars`           | the `transfert` client of Accounts                             |
| `VITE_SITE`              | build, optional                | the address of the site                                        |
| `VITE_ACCOUNTS_SITE`     | build, optional                | the address of Accounts                                        |
| `VITE_BOITES_SITE`       | build, optional                | the address of Boites, whose files people can send             |
| `VITE_FADE_SITE`         | build, optional                | the address of Fade, which takes in the photos behind a link |
| `VITE_SORTIES_SITE`      | build, optional                | the address of Sorties, which shows the files of a sortie |

The limits of one transfer are constants in
`packages/transfert-sdk/src/transfer.ts`. What a person may keep behind links
comes from their plan: see
[`packages/flags`](https://github.com/shikanime-studio/websites/tree/main/packages/flags).
On your computer everyone has the plan `standard`. How many links someone makes
in a minute is `SENDING_PACE` in `wrangler.jsonc`, and how many passwords are
tried on a link is `PASSWORD_PACE`.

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
  --redirect $live/accounts-files \
  --redirect $local/accounts \
  --redirect $local/accounts-files \
  --uses files --own boxes
```

`--own boxes` lets Transfert ask in its own name for what Boites keeps for its
links. Without it, nobody can open those files.

## Change a limit

How many emails someone sends in a day, how long files wait: each has a usual
value and the name of a variable in `src/lib/policy.ts`. Change the usual value
there, or set the variable in `vars` of `wrangler.jsonc`:

```jsonc
"vars": { "EMAILS_A_DAY_MOST": "20" },
```

What pages follow has a name that begins with `VITE_`, and is set when the app
is built. How much room each person has is no such limit: a flag of
`packages/flags` decides it.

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
| `src/lib/emails/`                 | sending a link by email or to a handle, and how that went |
| `src/lib/links/`                  | what is said of a link, and who may open it          |
| `src/lib/waiting/`                | files that wait on the device, and sending them      |
| `src/lib/boites/picking.ts`       | files that someone keeps in Boites, to send them     |
| `src/lib/boites/passing.ts`       | sending large files of the device by way of Boites   |
| `src/lib/boites/keeping.ts`       | having Boites keep them for a link, and letting go   |
| `src/lib/phase.ts`                | the steps of sending: idle, chosen, uploading, done  |
| `src/i18n/messages.ts`            | the texts in English, French and Japanese            |
| `src/lib/plan-limits.ts`          | what the plan of someone allows                      |
| `src/platform.ts` | all that comes from Cloudflare |
| `src/lib/bucket.ts` | where the contents of files are |
| `src/lib/policy.ts`               | limits and times, each with its variable             |
| `src/lib/transfer-store.ts`       | links and their files                               |
| `src/lib/studio-room.ts`          | room for everyone together      |
| `src/lib/usage/uses.ts`           | what someone uses, for the usage page of Accounts    |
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
- Past 100 MiB from the device, the page sends the files by way of Boites. The
  server checks 100 MiB for each file, 50 files, and the quota. Only the 50 counts
  for files in Boites.
- D1 takes 100 values in a statement, so rows are added 16 at a time.
- The zip is streamed and does not compress: a Worker has 128 MB of memory, and
  photos do not get smaller.

## Deploy

Merging to `main` applies its new migrations, and then deploys it: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).
