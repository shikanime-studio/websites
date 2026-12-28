// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { faultsOfSchema } from "@shikanime-studio/config/tables";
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

/**
 * What was live before the apps agreed on one way, see AGENTS.md. Take a line out
 * when it is put right. Nothing new goes in.
 */
const before = [
  "sorties is plural: name the table after one row",
  "sorties.id numbers its rows: use an id of text",
  "sorties.description is empty when missing: make it null",
  "sorties.character_name is empty when missing: make it null",
  "sorties.location_name is empty when missing: make it null",
  "sorties.location_query is empty when missing: make it null",
  "sorties.invitees holds JSON as plain text: use the json mode",
  "sorties.photographer_id does not say what happens when its row goes",
  "sorties.client_id does not say what happens when its row goes",
  "sorties_photographer_idx is not named after sorties and what it finds",
  "sorties_client_idx is not named after sorties and what it finds",
  "sorties_share_token_idx is not named after sorties and what it finds",
  "sortie_attendees is plural: name the table after one row",
  "sortie_attendees.id numbers its rows: use an id of text",
  "sortie_attendees.sortie_id does not say what happens when its row goes",
  "sortie_attendees.user_id does not say what happens when its row goes",
  "sortie_attendees_unique_idx is not named after sortie_attendees and what it finds",
  "sortie_locations is plural: name the table after one row",
  "sortie_locations.id numbers its rows: use an id of text",
  "sortie_locations.sortie_id does not say what happens when its row goes",
  "sortie_locations.user_id does not say what happens when its row goes",
  "sortie_locations_user_idx is not named after sortie_locations and what it finds",
  "series.id numbers its rows: use an id of text",
  "series_name_idx is not named after series and what it finds",
  "characters is plural: name the table after one row",
  "characters.id numbers its rows: use an id of text",
  "characters.series_id does not say what happens when its row goes",
  "characters_name_series_idx is not named after characters and what it finds",
  "characters_name_noseries_idx is not named after characters and what it finds",
  "characters_series_idx is not named after characters and what it finds",
  "sortie_characters is plural: name the table after one row",
  "sortie_characters.id numbers its rows: use an id of text",
  "sortie_characters.sortie_id does not say what happens when its row goes",
  "sortie_characters.character_id does not say what happens when its row goes",
  "sortie_characters_unique_idx is not named after sortie_characters and what it finds",
  "sortie_cast.id numbers its rows: use an id of text",
  "sortie_cast.display_name is empty when missing: make it null",
  "sortie_cast.sortie_id does not say what happens when its row goes",
  "sortie_cast.user_id does not say what happens when its row goes",
  "sortie_cast_user_idx is not named after sortie_cast and what it finds",
  "sortie_cast_sortie_idx is not named after sortie_cast and what it finds",
  "sortie_invites is plural: name the table after one row",
  "sortie_invites.id numbers its rows: use an id of text",
  "sortie_invites.label is empty when missing: make it null",
  "sortie_invites.sortie_id does not say what happens when its row goes",
  "sortie_invites.created_by does not say what happens when its row goes",
  "sortie_invites_token_idx is not named after sortie_invites and what it finds",
  "sortie_invites_sortie_idx is not named after sortie_invites and what it finds",
  "sortie_photos is plural: name the table after one row",
  "sortie_photos.id numbers its rows: use an id of text",
  "sortie_photos.sortie_id does not say what happens when its row goes",
  "sortie_photos.uploaded_by does not say what happens when its row goes",
  "sortie_photos_sortie_idx is not named after sortie_photos and what it finds",
  "sortie_calendars is plural: name the table after one row",
  "sortie_calendars.id numbers its rows: use an id of text",
  "sortie_calendars.failed says yes or no: say when, or name the states",
  "sortie_calendars.user_id does not say what happens when its row goes",
  "sortie_calendars_unique_idx is not named after sortie_calendars and what it finds",
  "sortie_busy.id numbers its rows: use an id of text",
  "sortie_busy.starts_at is a time: keep it as a timestamp, in seconds",
  "sortie_busy.ends_at is a time: keep it as a timestamp, in seconds",
  "sortie_busy_calendar_idx is not named after sortie_busy and what it finds",
  "sortie_deliveries is plural: name the table after one row",
  "sortie_deliveries.id numbers its rows: use an id of text",
  "sortie_deliveries.sent_by does not say what happens when its row goes",
  "sortie_deliveries_transfer_idx is not named after sortie_deliveries and what it finds",
  "sortie_deliveries_sortie_idx is not named after sortie_deliveries and what it finds",
  "sortie_folders is plural: name the table after one row",
  "sortie_folders.seats holds JSON as plain text: use the json mode",
  "sortie_folders.made_by does not say what happens when its row goes",
  "notifications is plural: name the table after one row",
  "notifications.id numbers its rows: use an id of text",
  "notifications.is_read says yes or no: say when, or name the states",
  "notifications.user_id does not say what happens when its row goes",
  "notifications_user_idx is not named after notifications and what it finds",
  "photographer_profiles is plural: name the table after one row",
  "photographer_profiles.headline is empty when missing: make it null",
  "photographer_profiles.bio is empty when missing: make it null",
  "photographer_profiles.location is empty when missing: make it null",
  "photographer_profiles.instagram is empty when missing: make it null",
  "photographer_profiles.links holds JSON as plain text: use the json mode",
  "photographer_profiles.accept_requests says yes or no: say when, or name the states",
  "photographer_profiles.user_id does not say what happens when its row goes",
  "photographer_profiles_slug_idx is not named after photographer_profiles and what it finds",
];

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual(before);
});
