# @shikanime-studio/platform

What an app needs of where it runs, under one name for whoever gives it.
Cloudflare is the only one today. The code of an app asks for a `Database`, and
only its `src/platform.ts` says that it is D1.

| Entry          | Gives                                                                  |
| -------------- | ---------------------------------------------------------------------- |
| `.`            | `Database`: the service, its type `Db`, `query`, `partsOf`, `rowsFor` |
| `./cloudflare` | `openD1`: a database of Cloudflare D1, by its binding                  |
| `./memory`     | `openMemory`: a database in memory, for tests                          |

## Keep rows

```ts
// src/platform.ts, the only file that names Cloudflare
export const openDatabase = () => openD1(env.DB);

// where the app answers
Layer.sync(Database.Database, openDatabase);

// everywhere else
const links = yield* Database.query((db) =>
  db.select().from(pageLinks).where(eq(pageLinks.userId, id)),
);
```

What all databases here hold to, and `src/database.spec.ts` checks for each:

- **Together or not at all** — `db.batch([…])` runs statements in their order,
  and changes nothing when one fails. There is no `db.transaction`
- **Written-out SQL** — `db.writeAll([…])` does the same for `sql` templates, which
  `batch` can't take on D1
- **100 values** — A statement takes no more. `partsOf` cuts a list for
  `inArray`, and `rowsFor` cuts rows for `insert`
- **What was changed** — Ask with `.returning()`. How many rows a statement
  touched is told by each host in its own way

## In a test

```ts
const db = openMemory(migrated().sqlite);
```

It refuses what D1 refuses, so a list that is too long fails there too.

## Another host

Add an entry beside `./cloudflare` that gives a `Db`, and name it in
`src/testings/databases.ts`: the same laws are then checked for it.

## What is not here

Durable Objects, timers and the deployment are Cloudflare's own, and an app that
uses them says so.
