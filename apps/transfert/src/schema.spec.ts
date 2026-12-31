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

/** Empty for what is missing, as it was before. */
const maybe = (some: string) => fc.constantFrom("", some);
const time = fc.integer({ min: 0, max: 2 ** 42 });
const seconds = (at: number) => Math.floor(at / 1000);
const orNull = (value: string) => value || null;

const entry = fc.record({
  kind: fc.constantFrom("file", "folder"),
  modifiedAt: time,
  deletedAt: fc.option(time),
  project: maybe("a project"),
  addedBy: maybe("a"),
});
const upload = fc.record({
  createdAt: time,
  project: maybe("a project"),
  addedBy: maybe("a"),
  parts: fc.nat(4),
});
const transfer = fc.record({
  title: fc.string(),
  key: maybe("a key"),
  createdAt: fc.nat(),
});

it("keeps everything once times are in seconds and nothing is empty", async () => {
  await fc.assert(
    fc.property(
      fc.array(entry, { maxLength: 9 }),
      fc.array(upload, { maxLength: 9 }),
      fc.array(transfer, { maxLength: 9 }),
      (entries, uploads, transfers) => {
        const { sqlite, migrate } = migrated("0005");
        const put = (
          table: string,
          row: Record<string, number | string | null>,
        ) =>
          sqlite
            .prepare(
              `INSERT INTO ${table} (${Object.keys(row).join()})
               VALUES (${Object.keys(row).fill("?").join()})`,
            )
            .run(...Object.values(row));
        const all = (table: string) =>
          sqlite
            .prepare(`SELECT * FROM ${table} ORDER BY rowid`)
            .all()
            .map((row) => ({ ...row }));

        sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
        const own = { user_id: "a", folder: "root", size: 1 };
        for (const [at, one] of entries.entries()) {
          put("drive_entry", {
            ...own,
            id: `${at}`,
            name: `${at}`,
            kind: one.kind,
            revision: one.kind === "file" ? `contents ${at}` : "",
            modified_at: one.modifiedAt,
            deleted_at: one.deletedAt,
            project: one.project,
            added_by: one.addedBy,
          });
        }
        for (const [at, one] of uploads.entries()) {
          put("drive_upload", {
            ...own,
            id: `${at}`,
            name: `${at}`,
            created_at: one.createdAt,
            project: one.project,
            added_by: one.addedBy,
          });
          for (let part = 0; part < one.parts; part++) {
            put("drive_part", { upload: `${at}`, part, etag: `${at} ${part}` });
          }
        }
        for (const [at, one] of transfers.entries()) {
          put("transfer", {
            id: `${at}`,
            filename: "f",
            size: 1,
            user_id: "a",
            object_key: one.key,
            title: one.title,
            created_at: one.createdAt,
            expires_at: one.createdAt,
          });
        }
        const before = {
          entries: all("drive_entry"),
          uploads: all("drive_upload"),
          parts: all("drive_part"),
          transfers: all("transfer"),
        };

        migrate("0006");

        expect(all("drive_entry")).toEqual(
          before.entries.map((row, at) => ({
            ...row,
            revision: orNull(
              entries[at]!.kind === "file" ? `contents ${at}` : "",
            ),
            modified_at: seconds(entries[at]!.modifiedAt),
            deleted_at:
              entries[at]!.deletedAt === null
                ? null
                : seconds(entries[at]!.deletedAt),
            project: orNull(entries[at]!.project),
            added_by: orNull(entries[at]!.addedBy),
          })),
        );
        expect(all("drive_upload")).toEqual(
          before.uploads.map((row, at) => ({
            ...row,
            created_at: seconds(uploads[at]!.createdAt),
            project: orNull(uploads[at]!.project),
            added_by: orNull(uploads[at]!.addedBy),
          })),
        );
        expect(all("drive_part")).toEqual(before.parts);
        expect(all("transfer")).toEqual(
          before.transfers.map((row, at) => ({
            ...row,
            object_key: transfers[at]!.key || `${at}`,
            title: orNull(transfers[at]!.title),
          })),
        );
        expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
      },
    ),
  );
});

it("keeps every link and its files once a link is a row of its own", async () => {
  const link = fc.record({
    id: fc.stringMatching(/^[0-9a-z]{20}$/),
    title: fc.option(fc.string({ minLength: 1 })),
    sentWith: fc.option(fc.constantFrom("sorties", "fade")),
    expiresAt: fc.nat(),
    files: fc.array(
      fc.record({
        filename: fc.string({ minLength: 1 }),
        size: fc.nat(),
        downloads: fc.nat(9),
        seen: fc.nat(9),
      }),
      { minLength: 1, maxLength: 12 },
    ),
  });
  const links = fc.uniqueArray(link, {
    maxLength: 6,
    selector: ({ id }) => id,
  });
  await fc.assert(
    fc.property(links, (links) => {
      const { sqlite, migrate } = migrated("0007");
      sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
      const put = sqlite.prepare(
        `INSERT INTO transfer (id, filename, size, position, object_key,
           user_id, title, sent_with, downloads, download_seen, created_at,
           expires_at) VALUES (?, ?, ?, ?, ?, 'a', ?, ?, ?, ?, 1, ?)`,
      );
      for (const { id, title, sentWith, expiresAt, files } of links) {
        for (const [at, file] of files.entries()) {
          const key = `${id}/${at}`;
          put.run(
            ...[key, file.filename, file.size, at, key, title, sentWith],
            ...[file.downloads, file.seen, expiresAt],
          );
        }
      }

      migrate("0008");

      const all = (query: string) =>
        sqlite
          .prepare(query)
          .all()
          .map((row) => ({ ...row }));
      const inOrder = links.toSorted((a, b) => (a.id < b.id ? -1 : 1));
      const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
      expect(all("SELECT * FROM transfer ORDER BY id")).toEqual(
        inOrder.map(({ id, title, sentWith, expiresAt, files }) => ({
          id,
          user_id: "a",
          title,
          message: null,
          password_hash: null,
          sent_with: sentWith,
          download_count: sum(files.map(({ downloads }) => downloads)),
          download_seen_count: sum(files.map(({ seen }) => seen)),
          created_at: 1,
          expires_at: expiresAt,
        })),
      );
      expect(
        all("SELECT * FROM transfer_file ORDER BY transfer_id, position"),
      ).toEqual(
        inOrder.flatMap(({ id, files }) =>
          files.map(({ filename, size }, position) => ({
            transfer_id: id,
            position,
            filename,
            size_bytes: size,
            object_key: `${id}/${position}`,
          })),
        ),
      );
    }),
  );
});

it("lets go of the drive alone, and keeps who is signed in", () => {
  const { sqlite, migrate } = migrated("0010");
  const tables = () =>
    sqlite
      .prepare("SELECT name FROM sqlite_schema WHERE type = 'table'")
      .all()
      .map(({ name }) => String(name));
  const providers = ["accounts", "accounts-fade-projects", "google"];
  sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
  const put = sqlite.prepare(
    `INSERT INTO account (id, account_id, provider_id, user_id, created_at,
       updated_at) VALUES (?, 'a', ?, 'a', 0, 0)`,
  );
  for (const provider of providers) put.run(provider, provider);
  const before = tables();

  migrate("0011");

  expect(before.filter((name) => !tables().includes(name)).sort()).toEqual([
    "drive_entry",
    "drive_home",
    "drive_part",
    "drive_upload",
  ]);
  expect(
    sqlite.prepare("SELECT provider_id AS id FROM account ORDER BY id").all(),
  ).toMatchObject(providers.map((id) => ({ id })));
});

it("forgets who let it into Google Drive or Fade's projects, and no one else", () => {
  const { sqlite, migrate } = migrated("0011");
  const staying = ["accounts", "accounts-files"];
  sqlite.exec("INSERT INTO user VALUES ('a', 'A', 'a@a', 1, NULL, 0, 0)");
  const put = sqlite.prepare(
    `INSERT INTO account (id, account_id, provider_id, user_id, created_at,
       updated_at) VALUES (?, 'a', ?, 'a', 0, 0)`,
  );
  for (const provider of [...staying, "accounts-fade-projects", "google"]) {
    put.run(provider, provider);
  }

  migrate("0012");

  expect(
    sqlite.prepare("SELECT provider_id AS id FROM account ORDER BY id").all(),
  ).toMatchObject(staying.map((id) => ({ id })));
});
