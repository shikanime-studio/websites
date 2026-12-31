---
position: 2
label: Develop
---

# Develop Boites

Boites is a TanStack Start app on Cloudflare Workers, which also answers the
studio's other apps. It is in
[`apps/boites`](https://github.com/shikanime-studio/websites/tree/main/apps/boites).

## Run it

```sh
pnpm db:migrate:local
pnpm dev                 # http://localhost:3108
```

Without `GOOGLE_CLIENT_SECRET` in `.dev.vars`, **Connect Google Drive** is greyed
out. To sign in, Boites needs [Accounts](../accounts/develop.md) on port 3101,
and two secrets in `.dev.vars`: `BETTER_AUTH_SECRET`, any long text, and
`ACCOUNTS_CLIENT_SECRET`, which Accounts gives when you
[register the app](../accounts/guides/register-an-app.md). To have room, a person
has to be in its database:

```sh
pnpm exec wrangler d1 execute boites --local --command \
  "INSERT INTO person (id, storage_since)
   VALUES ('<id in Accounts>', unixepoch())"
```

## Test it

`pnpm test` runs it on a local D1 and R2, and takes about half a minute. The
same laws as for every other place for files are in
`packages/vfs/src/testings/laws.ts`.

`pnpm test:e2e` goes through the page in a browser, and `pnpm test:offline`
through a build of it without a connection. They sign people in by writing to the
local database, so Accounts doesn't have to run.

## Change a limit

Each limit and time has a usual value and the name of a variable in
`src/lib/policy.ts`. Change the usual value there, or set the variable:

- `VITE_…` is read when the app is built, as the pages follow it too. An example
  is `VITE_BIN_KEPT_FOR`, for how long the bin keeps something.
- The others are in `vars` of `wrangler.jsonc`, for the Worker alone. An example
  is `UPLOAD_GIVEN_UP_AFTER: "3 days"`.

The guide says how long the bin keeps things, so change it as well. How much one
person can keep is a flag: see `packages/flags`.

## Where things are

| Path                      | What                                           |
| ------------------------- | ---------------------------------------------- |
| `src/server.ts`           | the calls, the pages and the daily clean-up    |
| `src/lib/policy.ts`       | the limits and times, each with its variable   |
| `src/routes`              | the pages, and files for the browser itself    |
| `src/components`          | what the pages are made of, by subject         |
| `src/lib/files/`          | what this browser has of someone's files, and what waits |
| `src/lib/search/`         | the names that this browser keeps, and finding in them |
| `src/lib/apps/`           | the apps that keep files for someone           |
| `src/lib/bin/`            | what the page of the bin shows                 |
| `src/lib/callers.ts`      | who asks: an app by its token, or the page by its cookie |
| `src/lib/passes.ts`       | what opens one box for someone else, for some minutes |
| `src/lib/file-answer.ts`  | a file as the browser saves or shows it        |
| `src/rpc/`                | who may ask, what answers each call, and how the page asks |
| `src/lib/boxes.ts`        | opening a box, and the room of its owner       |
| `src/lib/entries.ts`      | files and folders                              |
| `src/lib/bin.ts`          | what was deleted, putting it back, erasing it  |
| `src/lib/uploads.ts`      | files on their way                             |
| `src/lib/contents.ts`     | what is still needed, reading and erasing it   |
| `src/lib/storage.ts`      | what a storage has to do                       |
| `src/lib/r2-storage.ts`   | the studio's own storage, in R2                |
| `src/lib/google/`         | someone's own Google Drive, and its permission |
| `src/lib/places.ts`       | where new files go, which people choose        |
| `src/lib/storage/`        | what the settings show of that                 |
| `src/lib/storages.ts`     | which storage a person or a content has        |
| `src/lib/studio-room.ts`  | the room for everyone together                 |
| `src/lib/credit/`         | what credit pays for, and taking it by the day |
| `src/lib/changes.ts`      | what changed since                             |
| `src/lib/keeps.ts`        | versions that are kept                         |
| `src/lib/clean.ts`        | what is done once a day                        |
| `src/schema.ts`           | the tables                                     |

The contract and the client are in `packages/boites-sdk`.

## Known pitfalls

- The cookie counts only for what comes from a page of Boites. The other apps are
  of the same site for a browser, which sends it along with their calls too.
- The page comes from the same address as other people's files. Send files only
  with the headers of `packages/preview/src/file-headers.ts`.
- `openBox` needs the id of a person in Accounts, which is `account.account_id`.
  `user.id` is another one, which Better Auth gave them here.
- Every call goes through `openBox`, and every statement names the box. Keep it
  so: ids come from the app.
- What changes an entry is a batch that begins with `countChange`. Without it,
  devices don't hear of the change.
- What adds or erases bytes changes `used_bytes` of the person in the same batch.
  `miscounted` of the tests finds what was forgotten.
- An `insert` from a `select` gives every column, in the order of the schema.
- D1 takes 100 values in a statement. Longer lists go in as one JSON text, for
  `json_each`.
- A call is held in memory as a whole, and a Worker has 128 MB. So files come in
  parts, and the contract refuses a larger one.

## Deploy

Merging to `main` deploys it, unless its live database still waits for a
migration: see
[Change a database](../../contributing/deploy-a-web-app.md#change-a-database).

Its database, its bucket, its client in Accounts and its two secrets are there.

**Google Drive** is greyed out until `GOOGLE_CLIENT_SECRET` is set, with
`pnpm exec wrangler secret put GOOGLE_CLIENT_SECRET --name boites`. It is the
secret of Boites' own client in the
[Google Cloud console](https://console.cloud.google.com/apis/credentials), the
one of `GOOGLE_CLIENT_ID` in `wrangler.jsonc`. That client has to stay in the
same project at Google as Transfert's, or files that Transfert put there are
out of reach. A new secret there touches no other app.

To change the room for everyone, change `STUDIO_ROOM_BYTES` in `wrangler.jsonc`.
Keep all buckets of the studio within 10 GB.

To let people keep more with [credit](./architecture.md#past-what-is-free),
register Boites again in Accounts with `--own credit`, and make
`STUDIO_ROOM_BYTES` larger than the free part of one person. Until both are done,
nobody has more than what is free.

To give someone room, run the command above with `--remote` in place of
`--local`.

## What's next

- [How it is built](./architecture.md)
- [API](./api.md)
