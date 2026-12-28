// @vitest-environment node
import {
  faultsOfMigrations,
  migrated,
} from "@shikanime-studio/config/migrations";
import { faultsOfSchema } from "@shikanime-studio/config/tables";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import * as schema from "./schema";

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual([]);
});

it("has the tables that the migrations make", () => {
  expect(faultsOfMigrations(schema, migrated())).toEqual([]);
});

/** On a whole second, as the database wrote it. */
const moment = fc.integer({ min: 0, max: 2 ** 32 }).map((seconds) => ({
  seconds,
  text: new Date(seconds * 1000).toISOString().slice(0, 19).replace("T", " "),
}));
const ids = fc.uniqueArray(fc.integer({ min: 1, max: 9999 }), {
  minLength: 1,
  maxLength: 6,
});
const live = fc.record({
  makers: ids,
  items: ids,
  events: ids,
  name: fc.string(),
  image: fc.constantFrom("", "https://example.com/a.webp"),
  at: moment,
  isRead: fc.boolean(),
});

it("keeps what there is and who points at whom", async () => {
  await fc.assert(
    fc.property(live, ({ makers, items, events, name, image, at, isRead }) => {
      const { sqlite, migrate } = migrated("0002");
      const all = (query: string) =>
        sqlite
          .prepare(query)
          .all()
          .map((row) => ({ ...row }));
      const makerOf = (at: number) => makers[at % makers.length]!;

      sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
      const maker = sqlite.prepare(
        "INSERT INTO makers (id, name, created_at, updated_at) VALUES (?, ?, 1, 1)",
      );
      const follow = sqlite.prepare(
        "INSERT INTO users_to_makers VALUES ('a', ?, ?)",
      );
      for (const id of makers) {
        maker.run(id, name);
        follow.run(id, at.text);
      }
      const item = sqlite.prepare(
        "INSERT INTO items (id, name, maker_id, created_at, updated_at) VALUES (?, ?, ?, 1, 1)",
      );
      const vote = sqlite.prepare(
        `INSERT INTO votes (user_id, item_id, type, created_at, updated_at)
         VALUES ('a', ?, 'upvote', ?, ?)`,
      );
      for (const [index, id] of items.entries()) {
        item.run(id, name, makerOf(index));
        vote.run(id, at.text, at.text);
      }
      const event = sqlite.prepare(
        `INSERT INTO events (id, slug, name, description, image_url, starts_at,
           ends_at, created_at, updated_at)
         VALUES (?, ?, ?, '', ?, ?, ?, 1, 1)`,
      );
      const booth = sqlite.prepare(
        "INSERT INTO events_to_makers VALUES (?, ?)",
      );
      for (const [index, id] of events.entries()) {
        // Some days were kept with the time of midnight.
        const day = at.text.slice(0, 10);
        event.run(id, `event-${id}`, name, image, day, `${day}T00:00:00.000Z`);
        booth.run(id, makerOf(index));
      }
      sqlite
        .prepare(
          `INSERT INTO notifications (user_id, type, title, message, related_id,
             is_read, created_at)
           VALUES ('a', 'news', ?, '', ?, ?, ?)`,
        )
        .run(name, makerOf(0), Number(isRead), at.seconds);

      migrate();

      expect(all("SELECT id, name FROM maker ORDER BY rowid")).toEqual(
        [...makers].sort((a, b) => a - b).map((id) => ({ id: `${id}`, name })),
      );
      const byId = (a: { id: string }, b: { id: string }) =>
        a.id.localeCompare(b.id);
      expect(
        all(`SELECT item.id, item.name, maker_id, type, vote.created_at
             FROM vote INNER JOIN item ON item.id = item_id
             INNER JOIN maker ON maker.id = maker_id
             ORDER BY item.id`),
      ).toEqual(
        items
          .map((id, index) => ({
            id: `${id}`,
            name,
            maker_id: `${makerOf(index)}`,
            type: "upvote",
            created_at: at.seconds,
          }))
          .sort(byId),
      );
      expect(
        all(`SELECT id, slug, image_url, starts_on, ends_on, maker_id
             FROM event INNER JOIN event_maker ON event_id = id ORDER BY id`),
      ).toEqual(
        events
          .map((id, index) => ({
            id: `${id}`,
            slug: `event-${id}`,
            image_url: image || null,
            starts_on: at.text.slice(0, 10),
            ends_on: at.text.slice(0, 10),
            maker_id: `${makerOf(index)}`,
          }))
          .sort(byId),
      );
      expect(
        all("SELECT DISTINCT user_id, created_at FROM user_maker"),
      ).toEqual([{ user_id: "a", created_at: at.seconds }]);
      expect(
        all("SELECT title, related_id, read_at FROM notification"),
      ).toEqual([
        {
          title: name,
          related_id: `${makerOf(0)}`,
          read_at: isRead ? at.seconds : null,
        },
      ]);
      expect(all("PRAGMA foreign_key_check")).toEqual([]);
    }),
  );
});
