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

const told = fc.record({ app: fc.string(), key: fc.string() });

it("keeps the news, the choices and the devices under new names", async () => {
  await fc.assert(
    fc.property(
      fc.uniqueArray(told, { selector: ({ app, key }) => `${app}\n${key}` }),
      fc.uniqueArray(fc.string(), { maxLength: 4 }),
      fc.uniqueArray(fc.webUrl(), { maxLength: 4 }),
      fc.string(),
      (news, muted, endpoints, auth) => {
        const { sqlite, migrate } = migrated("0008");
        const all = (query: string) =>
          sqlite
            .prepare(query)
            .all()
            .map((row) => ({ ...row }));
        sqlite.exec(`
          INSERT INTO user (id, name, email, email_verified, created_at,
            updated_at) VALUES ('a', 'A', 'a@a', 1, 0, 0);
          INSERT INTO session (id, expires_at, token, created_at, updated_at,
            user_id) VALUES ('s', 1, 't', 0, 0, 'a');
        `);
        const tell = sqlite.prepare(
          `INSERT INTO news (id, user_id, app, key, words, path, told_at)
           VALUES (?, 'a', ?, ?, '{}', '/', 1)`,
        );
        for (const [at, { app, key }] of news.entries()) {
          tell.run(`${at}`, app, key);
        }
        const mute = sqlite.prepare(
          "INSERT INTO muted_news (user_id, app) VALUES ('a', ?)",
        );
        for (const app of muted) mute.run(app);
        const device = sqlite.prepare(
          `INSERT INTO push_device (id, user_id, session_id, endpoint,
             public_key, auth, language, created_at)
           VALUES (?, 'a', 's', ?, 'k', ?, 'en', 1)`,
        );
        for (const [at, endpoint] of endpoints.entries()) {
          device.run(`${at}`, endpoint, auth);
        }

        migrate("0009");

        expect(
          all("SELECT client_id AS app, topic AS key FROM news ORDER BY rowid"),
        ).toEqual(news);
        expect(all("SELECT client_id FROM muted_app ORDER BY rowid")).toEqual(
          muted.map((client_id) => ({ client_id })),
        );
        expect(
          all(`SELECT endpoint_url, auth_secret FROM push_device
               ORDER BY rowid`),
        ).toEqual(
          endpoints.map((endpoint_url) => ({
            endpoint_url,
            auth_secret: auth,
          })),
        );
        expect(all("PRAGMA foreign_key_check")).toEqual([]);
      },
    ),
    { numRuns: 50 },
  );
});
