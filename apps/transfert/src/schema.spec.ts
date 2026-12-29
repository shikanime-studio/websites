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

        migrate();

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
            google_id: null,
          })),
        );
        expect(all("drive_upload")).toEqual(
          before.uploads.map((row, at) => ({
            ...row,
            created_at: seconds(uploads[at]!.createdAt),
            project: orNull(uploads[at]!.project),
            added_by: orNull(uploads[at]!.addedBy),
            google_id: null,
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
