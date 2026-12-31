// @vitest-environment node
import {
  faultsOfMigrations,
  migrated,
} from "@shikanime-studio/config/migrations";
import { faultsOfSchema } from "@shikanime-studio/config/tables";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "./schema";

it("names and stores things as the other apps do", () => {
  expect(faultsOfSchema(schema)).toEqual([]);
});

it("has the tables that the migrations make", () => {
  expect(faultsOfMigrations(schema, migrated())).toEqual([]);
});

/** The database before a migration, with one person, `a`, in it. */
function before(migration: string) {
  const { sqlite, migrate } = migrated(migration);
  sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
  return {
    migrate,
    add: (table: string, row: Record<string, number | string | null>) => {
      const columns = Object.keys(row);
      sqlite
        .prepare(
          `INSERT INTO ${table} (${columns.join(", ")})
           VALUES (${columns.map(() => "?").join(", ")})`,
        )
        .run(...Object.values(row));
    },
    all: (query: string) =>
      sqlite
        .prepare(query)
        .all()
        .map((row) => ({ ...row })),
  };
}

const photo = fc.record({
  sortie: fc.integer({ min: 1, max: 3 }),
  file: fc.stringMatching(/^[a-z0-9]{1,12}$/),
});

describe("the migration that names the tables after the app", () => {
  it("keeps every photo, its sortie, and the news about it", async () => {
    await fc.assert(
      fc.property(fc.array(photo, { maxLength: 20 }), (photos) => {
        const { add, all, migrate } = before("0010");
        for (const id of [1, 2, 3]) {
          add("commissions", {
            id,
            title: "T",
            photographer_id: "a",
            client_id: "a",
            share_token: `token${id}`,
            created_at: 0,
            updated_at: 0,
          });
        }
        for (const [index, { sortie, file }] of photos.entries()) {
          add("commission_photos", {
            commission_id: sortie,
            object_key: `commissions/${sortie}/${file}`,
            content_type: "image/webp",
            size: 1,
            uploaded_by: "a",
            created_at: 0,
          });
          add("notifications", {
            user_id: "a",
            type: index % 2 ? "photos_added" : "commission_requested",
            title: "T",
            message: "M",
            related_id: sortie,
            related_type: "commission",
            created_at: 0,
          });
        }

        migrate("0015");

        expect(
          all(`SELECT sortie_id, object_key FROM sortie_photo
               INNER JOIN sortie ON sortie.id = sortie_id
               ORDER BY sortie_photo.rowid`),
        ).toEqual(
          photos.map(({ sortie, file }) => ({
            sortie_id: `${sortie}`,
            object_key: `sorties/${sortie}/${file}`,
          })),
        );
        expect(
          all("SELECT type, related_type FROM notification ORDER BY rowid"),
        ).toEqual(
          photos.map((_, index) => ({
            type: index % 2 ? "photos_added" : "sortie_requested",
            related_type: "sortie",
          })),
        );
        expect(all("PRAGMA foreign_key_check")).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });
});

/** Often empty, which is how a missing text was kept. */
const words = fc.oneof(fc.constant(""), fc.string());
const seconds = fc.integer({ min: 0, max: 2 ** 32 });
const live = fc.record({
  ids: fc.uniqueArray(fc.integer({ min: 1, max: 9999 }), {
    minLength: 1,
    maxLength: 5,
  }),
  text: words,
  at: seconds,
  busy: fc.array(fc.tuple(seconds, seconds), { maxLength: 4 }),
  invitees: fc.array(fc.record({ name: words, email: words })),
  hasFailed: fc.boolean(),
  isRead: fc.boolean(),
  takesRequests: fc.boolean(),
  /** The database wrote the time itself for some, as text. */
  isDatedInWords: fc.boolean(),
});

describe("the migration that stores things as the other apps do", () => {
  it("keeps what there is, in its order, and who points at whom", async () => {
    await fc.assert(
      fc.property(live, (given) => {
        const { ids, text, at, busy, invitees } = given;
        const { add, all, migrate } = before("0014");
        const kept = JSON.stringify(invitees);
        const date = given.isDatedInWords
          ? new Date(at * 1000).toISOString().slice(0, 19).replace("T", " ")
          : at;
        for (const id of ids) {
          const of = { id, sortie_id: id };
          add("sorties", {
            id,
            title: text,
            description: text,
            character_name: text,
            location_name: text,
            location_query: text,
            photographer_id: "a",
            client_id: "a",
            share_token: `token${id}`,
            invitees: kept,
            created_at: at,
            updated_at: at,
          });
          add("series", { id, name: `${id}`, created_at: at });
          add("characters", { id, name: text, series_id: id, created_at: at });
          add("sortie_characters", { ...of, character_id: id, position: id });
          add("sortie_attendees", { ...of, user_id: "a", created_at: date });
          add("sortie_cast", {
            ...of,
            role: "assistant",
            user_id: "a",
            display_name: text,
            created_at: at,
          });
          add("sortie_invites", {
            ...of,
            token: `${id}`,
            role: "assistant",
            label: text,
            created_by: "a",
            created_at: at,
          });
          add("sortie_photos", {
            ...of,
            object_key: `sorties/${id}/${id}.webp`,
            content_type: "image/webp",
            size: id,
            uploaded_by: "a",
            created_at: at,
          });
          add("sortie_calendars", {
            ...of,
            user_id: "a",
            read_at: at,
            failed: Number(given.hasFailed),
          });
          for (const [starts, ends] of busy) {
            add("sortie_busy", {
              calendar_id: id,
              starts_at: starts * 1000,
              ends_at: ends * 1000,
              first_seen_at: at,
            });
          }
          add("sortie_deliveries", {
            ...of,
            transfer_id: `${id}`,
            sent_by: "a",
            file_count: 1,
            size: id,
            created_at: at,
            expires_at: at,
          });
          add("sortie_folders", {
            sortie_id: id,
            project_id: `${id}`,
            made_by: "a",
            created_at: at,
          });
          add("notifications", {
            id,
            user_id: "a",
            type: "news",
            title: text,
            message: text,
            related_id: id,
            is_read: Number(given.isRead),
            created_at: at,
          });
        }
        add("photographer_profiles", {
          user_id: "a",
          slug: "a",
          headline: text,
          bio: text,
          location: text,
          instagram: text,
          links: kept,
          accept_requests: Number(given.takesRequests),
          updated_at: date,
        });

        migrate("0015");

        const told = text || null;
        const inOrder = [...ids].sort((a, b) => a - b).map(String);
        expect(
          all(`SELECT id, title, description, character_name, location_name,
                 location_query, invitees, created_at
               FROM sortie ORDER BY rowid`),
        ).toEqual(
          inOrder.map((id) => ({
            id,
            title: text,
            description: told,
            character_name: told,
            location_name: told,
            location_query: told,
            invitees: kept,
            created_at: at,
          })),
        );
        // Everything of a sortie had its number too, so all of it still meets.
        expect(
          all(`SELECT sortie.id, series.name AS series, position,
                 attendee.created_at AS joined_at,
                 display_name, label,
                 object_key, read_at, failed_at IS NOT NULL AS failed,
                 transfer_id, project_id, seats
               FROM sortie
               INNER JOIN sortie_character AS link ON link.sortie_id = sortie.id
               INNER JOIN "character" ON "character".id = character_id
               INNER JOIN series ON series.id = series_id
               INNER JOIN sortie_attendee AS attendee
                 ON attendee.sortie_id = sortie.id
               INNER JOIN sortie_cast ON sortie_cast.sortie_id = sortie.id
               INNER JOIN sortie_invite ON sortie_invite.sortie_id = sortie.id
               INNER JOIN sortie_photo ON sortie_photo.sortie_id = sortie.id
               INNER JOIN sortie_calendar AS calendar
                 ON calendar.sortie_id = sortie.id
               INNER JOIN sortie_delivery AS delivery
                 ON delivery.sortie_id = sortie.id
               INNER JOIN sortie_folder AS folder
                 ON folder.sortie_id = sortie.id
               ORDER BY sortie.rowid`),
        ).toEqual(
          inOrder.map((id) => ({
            id,
            series: id,
            position: Number(id),
            joined_at: at,
            display_name: told,
            label: told,
            object_key: `sorties/${id}/${id}.webp`,
            read_at: at,
            failed: Number(given.hasFailed),
            transfer_id: id,
            project_id: id,
            seats: "[]",
          })),
        );
        expect(
          all(`SELECT calendar_id, starts_at, ends_at, first_seen_at
               FROM sortie_busy
               INNER JOIN sortie_calendar AS calendar
                 ON calendar.id = calendar_id
               ORDER BY calendar.rowid, sortie_busy.rowid`),
        ).toEqual(
          inOrder.flatMap((calendar_id) =>
            busy.map(([starts_at, ends_at]) => ({
              calendar_id,
              starts_at,
              ends_at,
              first_seen_at: at,
            })),
          ),
        );
        expect(
          all("SELECT related_id, read_at FROM notification ORDER BY rowid"),
        ).toEqual(
          inOrder.map((related_id) => ({
            related_id,
            read_at: given.isRead ? at : null,
          })),
        );
        expect(
          all(`SELECT headline, bio, location, instagram, links, requests,
                 updated_at
               FROM photographer_profile`),
        ).toEqual([
          {
            headline: told,
            bio: told,
            location: told,
            instagram: told,
            links: kept,
            requests: given.takesRequests ? "open" : "closed",
            updated_at: at,
          },
        ]);
        expect(all("PRAGMA foreign_key_check")).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });
});

const optional = fc.option(fc.string(), { nil: null });
const shoot = fc.record({
  character_name: optional,
  shooting_date: optional,
  location_query: optional,
  invitees: fc.json(),
  window_start: optional,
  event_id: optional,
  event_link: optional,
  size: fc.nat(),
  accuracy: fc.option(fc.nat(), { nil: null }),
  busy: fc.array(fc.tuple(seconds, seconds), { maxLength: 3 }),
  hasFolder: fc.boolean(),
  requests: fc.constantFrom("open", "closed"),
  instagram: optional,
});

describe("the migration that names columns after what they hold", () => {
  it("keeps every value, under its new name", async () => {
    await fc.assert(
      fc.property(fc.array(shoot, { maxLength: 4 }), (shoots) => {
        const { add, all, migrate } = before("0015");
        const times = { created_at: 1, updated_at: 2 };
        for (const [at, given] of shoots.entries()) {
          const id = `${at}`;
          const of = { id, sortie_id: id };
          const { size, accuracy, busy, hasFolder, requests, ...rest } = given;
          const { instagram, ...columns } = rest;
          add("user", {
            id: `client${id}`,
            name: id,
            email: `${id}@example.com`,
            email_verified: 1,
            ...times,
          });
          add("sortie", {
            ...columns,
            ...times,
            id,
            title: id,
            photographer_id: "a",
            client_id: `client${id}`,
            share_token: id,
          });
          add("sortie_location", {
            ...of,
            user_id: "a",
            lat: 1.5,
            lng: 2.5,
            accuracy,
          });
          add("sortie_photo", {
            ...of,
            object_key: id,
            content_type: "image/webp",
            size,
            uploaded_by: "a",
            created_at: 1,
          });
          add("sortie_delivery", {
            ...of,
            transfer_id: id,
            sent_by: "a",
            file_count: 1,
            size,
            created_at: 1,
            expires_at: 2,
          });
          add("sortie_calendar", { ...of, user_id: "a" });
          for (const [index, [starts_at, ends_at]] of busy.entries()) {
            add("sortie_busy", {
              id: `${id}-${index}`,
              calendar_id: id,
              starts_at,
              ends_at,
              first_seen_at: 1,
            });
          }
          if (hasFolder) {
            add("sortie_folder", {
              sortie_id: id,
              project_id: id,
              made_by: "a",
              seats: JSON.stringify([[id, "editor"]]),
              created_at: 1,
            });
          }
          add("photographer_profile", {
            user_id: `client${id}`,
            slug: id,
            instagram,
            requests,
          });
        }

        migrate("0016");

        expect(
          all(`SELECT led_by, requested_by, character_names, starts_local,
                 location_address, guests, window_starts_on, google_event_id,
                 google_event_url, accuracy_meters,
                 photo.size_bytes AS photo_bytes,
                 delivery.size_bytes AS delivery_bytes,
                 instagram_handle, request_policy,
                 project.created_by AS project_of, members
               FROM sortie
               INNER JOIN sortie_location AS location
                 ON location.sortie_id = sortie.id
               INNER JOIN sortie_photo AS photo ON photo.sortie_id = sortie.id
               INNER JOIN sortie_delivery AS delivery
                 ON delivery.sortie_id = sortie.id
               INNER JOIN photographer_profile AS profile
                 ON profile.user_id = requested_by
               LEFT JOIN sortie_project AS project
                 ON project.sortie_id = sortie.id
               ORDER BY sortie.rowid`),
        ).toEqual(
          shoots.map((given, at) => ({
            led_by: "a",
            requested_by: `client${at}`,
            character_names: given.character_name,
            starts_local: given.shooting_date,
            location_address: given.location_query,
            guests: given.invitees,
            window_starts_on: given.window_start,
            google_event_id: given.event_id,
            google_event_url: given.event_link,
            accuracy_meters: given.accuracy,
            photo_bytes: given.size,
            delivery_bytes: given.size,
            instagram_handle: given.instagram,
            request_policy: given.requests,
            project_of: given.hasFolder ? "a" : null,
            members: given.hasFolder
              ? JSON.stringify([[`${at}`, "editor"]])
              : null,
          })),
        );
        expect(
          all(`SELECT calendar_id, starts_at, ends_at
               FROM sortie_busy_time ORDER BY rowid`),
        ).toEqual(
          shoots.flatMap(({ busy }, at) =>
            busy.map(([starts_at, ends_at]) => ({
              calendar_id: `${at}`,
              starts_at,
              ends_at,
            })),
          ),
        );
        expect(all("PRAGMA foreign_key_check")).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });
});

describe("the migration that leaves handles to Accounts", () => {
  it("keeps every page, with its handle as a copy", async () => {
    const page = fc.record({
      handle: fc.stringMatching(/^[a-z0-9-]{2,48}$/),
      headline: fc.option(fc.string({ minLength: 1 })),
      links: fc.array(fc.record({ label: words, url: words })),
      request_policy: fc.constantFrom("open", "closed"),
      updated_at: seconds,
    });
    const pages = fc.uniqueArray(page, {
      maxLength: 5,
      selector: ({ handle }) => handle,
    });
    await fc.assert(
      fc.property(pages, (pages) => {
        const { add, all, migrate } = before("0017");
        const kept = pages.map(({ links, ...page }, at) => ({
          user_id: `user-${String(at)}`,
          ...page,
          links: JSON.stringify(links),
        }));
        for (const { handle, ...page } of kept) {
          add("user", {
            id: page.user_id,
            name: "",
            email: page.user_id,
            email_verified: 1,
            created_at: 0,
            updated_at: 0,
          });
          add("photographer_profile", { ...page, slug: handle });
        }

        migrate();

        expect(
          all(`SELECT user_id, handle, headline, links, request_policy, updated_at
               FROM photographer_profile ORDER BY user_id`),
        ).toEqual(kept);
      }),
      { numRuns: 40 },
    );
  });
});

describe("the migration that lets a sortie be about anything", () => {
  it("keeps the conventions that sorties go to", async () => {
    const slug = fc.option(fc.stringMatching(/^[a-z0-9]{1,8}-\d{4}$/));
    await fc.assert(
      fc.property(fc.array(slug, { maxLength: 8 }), seconds, (slugs, at) => {
        const { add, all, migrate } = before("0018");
        for (const [id, convention_slug] of slugs.entries()) {
          add("sortie", {
            id: `${id}`,
            title: "T",
            led_by: "a",
            requested_by: "a",
            share_token: `token${id}`,
            convention_slug,
            created_at: at,
            updated_at: at,
          });
        }

        migrate();

        expect(all("SELECT id FROM sortie ORDER BY rowid")).toEqual(
          slugs.map((_, id) => ({ id: `${id}` })),
        );
        expect(
          all(`SELECT sortie_id, client_id, subject_key, created_at
               FROM sortie_subject ORDER BY rowid`),
        ).toEqual(
          slugs.flatMap((subject_key, id) =>
            subject_key === null
              ? []
              : [
                  {
                    sortie_id: `${id}`,
                    client_id: "reiya",
                    subject_key,
                    created_at: at,
                  },
                ],
          ),
        );
        expect(all("PRAGMA foreign_key_check")).toEqual([]);
      }),
      { numRuns: 40 },
    );
  });
});

describe("the migration that deletes the notes", () => {
  it("leaves no note, and everything else of a sortie", async () => {
    await fc.assert(
      fc.property(
        fc.array(fc.record({ title: fc.string(), description: optional })),
        (sorties) => {
          const { add, all, migrate } = before("0019");
          for (const [at, { title, description }] of sorties.entries()) {
            add("sortie", {
              id: `${at}`,
              title,
              description,
              led_by: "a",
              requested_by: "a",
              share_token: `${at}`,
              created_at: 1,
              updated_at: 2,
            });
          }
          const kept = all("SELECT * FROM sortie ORDER BY rowid");
          migrate("0020");
          expect(all("SELECT * FROM sortie ORDER BY rowid")).toEqual(
            kept.map((sortie) => ({ ...sortie, description: null })),
          );
        },
      ),
      { numRuns: 60 },
    );
  });
});
