---
name: change-database
description:
  Use to add or change a table, a column, an index or a migration
  (src/schema.ts, Drizzle, D1).
---

# Change a database

1. Edit `src/schema.ts` of the app. Names follow the rules below.
2. Write the migration: `pnpm db:generate --name <what_it_does>`. Never write
   the numbers or `migrations/meta` by hand, and never edit a migration that is
   on `main`: make another one.
3. Read the `.sql` file that it wrote. `DROP` loses data. Drizzle can take a new
   name for a dropped column and an added one: then write
   `ALTER TABLE … RENAME COLUMN … TO …` yourself.
4. Try it: `pnpm db:migrate:local`.
5. Run `pnpm test`. `src/schema.spec.ts` checks names, and that the migrations
   make the tables of the code.
6. Say in the pull request what it does to the live data.

```ts
export const albums = sqliteTable(
  "album",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    visibility: text("visibility", { enum: ["hidden", "findable"] }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("album_user").on(table.userId, table.createdAt)],
);
```

> **Never run** `pnpm db:migrate:remote`, `wrangler d1 … --remote` or anything
> with `REMOTE=true`, unless the person asked for exactly that. They change the
> data of real people. A merge applies the migration by itself.

- The old code runs on the changed tables for a while. So add first. Drop in a
  later pull request, once nothing live reads the column.
- A new thing that is kept about people also goes in the privacy page
  (`packages/foundation/src/legal/texts`), in every language, with its date.

## Databases

Every app names and stores things the same way in its database. The tables of
Better Auth are Better Auth's, and come from
`packages/foundation/src/auth/tables.ts`.

- **Tables** — Singular and in `snake_case`, after one row: `ticket_message`.
  In the code the plural, `ticketMessages`. Settings of a person are columns of
  one `user_settings`, with `user_id` as its key
- **Ids** — `id`, a text that nobody can guess. A table that only links two
  others has both as its key
- **Never `is_`** — Nor `has_` or `can_`. What is stored or sent says when or
  which, not yes or no: a time (`findable_since`, null until then) or a named
  state (`visibility: hidden | findable`)
- **Times** — `integer` with `mode: "timestamp"`, in seconds. `_at` for what
  happened, `_since` for what holds from then on. A day is a text, `YYYY-MM-DD`,
  that ends in `_on`. A time on the clock of a place is a text that ends in
  `_local`, with that place's `timezone` beside it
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
  `entry_name` of Boites does
- **JSON** — `text` with `mode: "json"`, read through a Schema
- **Indexes** — `<table>_<what it finds>`: `entry_deleted`

`src/schema.spec.ts` checks this with `packages/config/src/tables.ts`.
`packages/config/src/migrations.ts` runs the migrations, to check that they make
the tables of the code and keep what is in them. A test that needs the tables of
a local D1 makes them with `applyMigrations` of
`@shikanime-studio/config/apply-migrations`. One in memory is faster, and
refuses what D1 refuses: `openMemory(migrated().sqlite)` of
`@shikanime-studio/platform/memory`.

D1 takes 100 values in a statement. Cut a list with `Database.partsOf`, and rows
with `Database.rowsFor`, of `packages/platform`. Merging a migration changes the
live database: the merge is the go-ahead.
