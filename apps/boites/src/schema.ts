import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

const storages = ["studio", "google"] as const;

/** Who opens the page of Boites, as Better Auth keeps them. */
export { accounts, rateLimits, sessions, users, verifications };

/**
 * People whose files are here, by their id in Accounts and nothing else. Apps
 * keep files for them too, so most of them may never open the page.
 */
export const people = sqliteTable("person", {
  id: text("id").primaryKey(),
  /** Since when they can keep files in our storage. Null when they can't. */
  storageSince: integer("storage_since", { mode: "timestamp" }),
  /**
   * What theirs take in our storage, uploads included, until erased. It is
   * counted along, as adding all of them up for each file reads too many rows.
   */
  usedBytes: integer("used_bytes").notNull().default(0),
  /** Where their new files go. */
  chosenStorage: text("chosen_storage", { enum: storages })
    .notNull()
    .default("studio"),
  /** The folder in their Google Drive that their files are in. */
  googleFolderId: text("google_folder_id"),
});

/** Files that belong together, and count for one person. */
export const boxes = sqliteTable(
  "box",
  {
    id: text("id").primaryKey(),
    /** Whose room its files take. */
    personId: text("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "no action" }),
    /** `drive` is open to every app, and `app` to the one that made it. */
    kind: text("kind", { enum: ["drive", "app"] }).notNull(),
    /** The app that made it, as Accounts knows it. */
    madeWith: text("made_with").notNull(),
    /** The number of the last thing that happened in it. */
    lastChange: integer("last_change").notNull().default(0),
    /** Up to here, files may be gone without a trace. */
    lastForgottenChange: integer("last_forgotten_change").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("box_person").on(table.personId),
    uniqueIndex("box_drive")
      .on(table.personId)
      .where(sql`${table.kind} = 'drive'`),
  ],
);

/** The files and folders of a box. The root is not among them. */
export const entries = sqliteTable(
  "entry",
  {
    id: text("id").primaryKey(),
    boxId: text("box_id")
      .notNull()
      .references(() => boxes.id, { onDelete: "no action" }),
    /** The folder it is in, or `root`. */
    folderId: text("folder_id").notNull(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["file", "folder"] }).notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    /** The content it has now. Null for a folder. */
    contentId: text("content_id"),
    modifiedAt: integer("modified_at", { mode: "timestamp" }).notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
    /** Which change of the box made it as it is. */
    lastChange: integer("last_change").notNull(),
    /** Who added it, by their id in Accounts. Null when no person did. */
    addedById: text("added_by_id"),
  },
  (table) => [
    uniqueIndex("entry_name")
      .on(table.boxId, table.folderId, table.name)
      .where(sql`${table.deletedAt} is null`),
    index("entry_change").on(table.boxId, table.lastChange, table.id),
    index("entry_content").on(table.contentId),
    index("entry_deleted").on(table.deletedAt),
  ],
);

/** Bytes in the storage, which are written once and never changed. */
export const contents = sqliteTable(
  "content",
  {
    /** The revision of a file, and the name of the bytes in our storage. */
    id: text("id").primaryKey(),
    boxId: text("box_id")
      .notNull()
      .references(() => boxes.id, { onDelete: "no action" }),
    sizeBytes: integer("size_bytes").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    /** Since when nothing needs it. It only waits to be erased. */
    unusedSince: integer("unused_since", { mode: "timestamp" }),
    /** Where it is, also once its owner chose another storage. */
    storage: text("storage", { enum: storages }).notNull().default("studio"),
    /** What it is called there, if not by its id. */
    storageName: text("storage_name"),
  },
  (table) => [
    index("content_box").on(table.boxId),
    index("content_unused").on(table.unusedSince),
  ],
);

/** Files on their way, and for a while those that arrived. */
export const uploads = sqliteTable(
  "upload",
  {
    /** Chosen by the device. The content, and a new file, get it as theirs. */
    id: text("id").primaryKey(),
    boxId: text("box_id")
      .notNull()
      .references(() => boxes.id, { onDelete: "no action" }),
    /** The file it is of, or null for a new one that has not arrived. */
    entryId: text("entry_id"),
    /** The only content it may take the place of, if it matters. */
    replacedContentId: text("replaced_content_id"),
    kind: text("kind", { enum: ["create", "replace"] }).notNull(),
    /** Where a new file goes. Null for the content of one that is there. */
    folderId: text("folder_id"),
    name: text("name"),
    sizeBytes: integer("size_bytes").notNull(),
    /** The storage's own id for it, if it has one. */
    multipartId: text("multipart_id"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    finishedAt: integer("finished_at", { mode: "timestamp" }),
    /** Its parts are to be erased, and nothing more is taken. */
    cancelledAt: integer("cancelled_at", { mode: "timestamp" }),
    /** Where it goes. */
    storage: text("storage", { enum: storages }).notNull().default("studio"),
    /** Who began it, by their id in Accounts. Null when no person did. */
    addedById: text("added_by_id"),
  },
  (table) => [
    index("upload_box").on(table.boxId),
    index("upload_created").on(table.createdAt),
  ],
);

export const uploadParts = sqliteTable(
  "upload_part",
  {
    uploadId: text("upload_id")
      .notNull()
      .references(() => uploads.id, { onDelete: "cascade" }),
    partNumber: integer("part_number").notNull(),
    etag: text("etag").notNull(),
  },
  (table) => [primaryKey({ columns: [table.uploadId, table.partNumber] })],
);

/** Contents that an app wants kept, whatever happens to the files. */
export const retentions = sqliteTable(
  "retention",
  {
    /** Chosen by the app, such as the id of a release. */
    id: text("id").primaryKey(),
    boxId: text("box_id")
      .notNull()
      .references(() => boxes.id, { onDelete: "no action" }),
    /** Another app that may read them and let them go, in its own name. */
    readWith: text("read_with"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("retention_box").on(table.boxId)],
);

export const retentionContents = sqliteTable(
  "retention_content",
  {
    retentionId: text("retention_id")
      .notNull()
      .references(() => retentions.id, { onDelete: "cascade" }),
    contentId: text("content_id")
      .notNull()
      .references(() => contents.id, { onDelete: "no action" }),
  },
  (table) => [
    primaryKey({ columns: [table.retentionId, table.contentId] }),
    index("retention_content_content").on(table.contentId),
  ],
);

export interface Schema extends Record<string, unknown> {
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  people: typeof people;
  boxes: typeof boxes;
  entries: typeof entries;
  contents: typeof contents;
  uploads: typeof uploads;
  uploadParts: typeof uploadParts;
  retentions: typeof retentions;
  retentionContents: typeof retentionContents;
}
