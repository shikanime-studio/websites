// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { getTableName, is } from "drizzle-orm";
import { getTableConfig, SQLiteTable } from "drizzle-orm/sqlite-core";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "./schema";

const RENAMING = "0010_sorties_names.sql";
const migrations = readdirSync("migrations")
  .filter((name) => name.endsWith(".sql"))
  .sort();

/** The database once every migration that `take` accepts has run. */
function migrated(take: (name: string) => boolean) {
  const sqlite = new DatabaseSync(":memory:");
  const run = (names: readonly string[]) => {
    for (const name of names) {
      sqlite.exec(readFileSync(`migrations/${name}`, "utf8"));
    }
  };
  run(migrations.filter(take));
  return { sqlite, run };
}

const tables = Object.values(schema).filter((each) => is(each, SQLiteTable));

describe("the tables of the code", () => {
  const { sqlite } = migrated(() => true);

  it.each(tables.map((table) => [getTableName(table), table] as const))(
    "%s has the columns and indexes that the migrations make",
    (name, table) => {
      const { columns, indexes } = getTableConfig(table);
      const made = sqlite
        .prepare("SELECT name FROM pragma_table_info(?)")
        .all(name)
        .map(({ name: each }) => each);
      expect(made).toEqual(expect.arrayContaining(columns.map((c) => c.name)));
      const indexed = sqlite
        .prepare("SELECT name FROM pragma_index_list(?)")
        .all(name)
        .map(({ name: each }) => each);
      expect(indexed).toEqual(
        expect.arrayContaining(indexes.map((i) => i.config.name)),
      );
    },
  );
});

const photo = fc.record({
  sortie: fc.integer({ min: 1, max: 3 }),
  file: fc.stringMatching(/^[a-z0-9]{1,12}$/),
});

describe("the migration that names the tables after the app", () => {
  it("keeps every photo, its sortie, and the news about it", async () => {
    await fc.assert(
      fc.property(fc.array(photo, { maxLength: 20 }), (photos) => {
        const { sqlite, run } = migrated((name) => name < RENAMING);
        sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
        for (const id of [1, 2, 3]) {
          sqlite
            .prepare(
              `INSERT INTO commissions (id, title, photographer_id, client_id,
                 share_token, created_at, updated_at)
               VALUES (?, 'T', 'a', 'a', ?, 0, 0)`,
            )
            .run(id, `token${id}`);
        }
        for (const [index, { sortie, file }] of photos.entries()) {
          sqlite
            .prepare(
              `INSERT INTO commission_photos (id, commission_id, object_key,
                 content_type, size, uploaded_by, created_at)
               VALUES (?, ?, ?, 'image/webp', 1, 'a', 0)`,
            )
            .run(index + 1, sortie, `commissions/${sortie}/${file}`);
          sqlite
            .prepare(
              `INSERT INTO notifications (user_id, type, title, message,
                 related_id, related_type, created_at)
               VALUES ('a', ?, 'T', 'M', ?, 'commission', 0)`,
            )
            .run(index % 2 ? "photos_added" : "commission_requested", sortie);
        }

        run(migrations.filter((name) => name >= RENAMING));

        expect(
          sqlite
            .prepare(
              `SELECT sortie_id, object_key FROM sortie_photos
               INNER JOIN sorties ON sorties.id = sortie_id
               ORDER BY sortie_photos.id`,
            )
            .all()
            .map((row) => ({ ...row })),
        ).toEqual(
          photos.map(({ sortie, file }) => ({
            sortie_id: sortie,
            object_key: `sorties/${sortie}/${file}`,
          })),
        );
        expect(
          sqlite
            .prepare("SELECT type, related_type FROM notifications ORDER BY id")
            .all()
            .map((row) => ({ ...row })),
        ).toEqual(
          photos.map((_, index) => ({
            type: index % 2 ? "photos_added" : "sortie_requested",
            related_type: "sortie",
          })),
        );
        expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });
});
