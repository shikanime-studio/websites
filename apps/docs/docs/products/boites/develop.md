---
sidebar_position: 2
sidebar_label: Develop
---

# Develop Boites

Boites is a Worker without pages. It is in
[`apps/boites`](https://github.com/shikanime-studio/websites/tree/main/apps/boites).

## Run it

```sh
pnpm db:migrate:local
pnpm dev                 # http://localhost:3108
```

It needs no secret. To answer an app, it needs
[Accounts](../accounts/develop.md) on port 3101, and the person in its database:

```sh
pnpm exec wrangler d1 execute boites --local \
  --command "INSERT INTO user (id, storage_since) VALUES ('<id in Accounts>', unixepoch())"
```

## Test it

`pnpm test` runs it on a local D1 and R2, and takes about half a minute. The
same laws as for every other place for files are in
`packages/vfs/src/laws-fixture.ts`.

## Where things are

| Path                      | What                                           |
| ------------------------- | ---------------------------------------------- |
| `src/worker.ts`           | the settings, the calls and the daily clean-up |
| `src/lib/server.ts`       | who may ask, and what answers each call        |
| `src/lib/boxes.ts`        | opening a box, and the room of its owner       |
| `src/lib/entries.ts`      | files and folders                              |
| `src/lib/bin.ts`          | what was deleted, putting it back, erasing it  |
| `src/lib/uploads.ts`      | files on their way                             |
| `src/lib/contents.ts`     | what is still needed, reading and erasing it   |
| `src/lib/storage.ts`      | what a storage has to do                       |
| `src/lib/r2-storage.ts`   | the studio's own storage, in R2                |
| `src/lib/google-storage.ts` | someone's own Google Drive                   |
| `src/lib/storages.ts`     | which storage a person or a content has        |
| `src/lib/studio-room.ts`  | the room for everyone together                 |
| `src/lib/changes.ts`      | what changed since                             |
| `src/lib/keeps.ts`        | versions that are kept                         |
| `src/lib/clean.ts`        | what is done once a day                        |
| `src/schema.ts`           | the tables                                     |

The contract and the client are in `packages/vfs/src/boites`.

## Known pitfalls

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

Merging to `main` does **not** deploy it. The first time:

1. Create the D1 database and the R2 bucket, both named `boites`.
2. Put the id of the database in `wrangler.jsonc`, as `database_id`.

Then, and after each merge, in `apps/boites`:

```sh
pnpm db:migrate:remote         # only when there is a new migration
pnpm build && pnpm run deploy
```

To change the room for everyone, change `STUDIO_ROOM_BYTES` in `wrangler.jsonc`.
Keep all buckets of the studio within 10 GB.

To give someone room, run the command above with `--remote` in place of
`--local`.

## What's next

- [How it is built](./architecture.md)
- [API](./api.md)
