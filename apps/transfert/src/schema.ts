import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/app/auth/tables";
import { relations, sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sessions, users, verifications };

export const transfers = sqliteTable("transfer", {
  id: text("id").primaryKey(),
  filename: text("filename").notNull(),
  size: integer("size").notNull(),
  /** Zero-based position within the transfer's file batch. */
  position: integer("position").notNull().default(0),
  /** What its contents are called in R2. */
  objectKey: text("object_key").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "no action" }),
  /** What the files are of. Null when only their names say it. */
  title: text("title"),
  /** The app that sent them for this person, or null for this site itself. */
  sentWith: text("sent_with"),
  downloads: integer("downloads").notNull().default(0),
  /** Downloads count the author has already seen on the home page. */
  downloadSeen: integer("download_seen").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

/** The files and folders of a drive. The root is not among them. */
export const driveEntries = sqliteTable(
  "drive_entry",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    /** The folder it is in, or `root`. */
    folder: text("folder").notNull(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["file", "folder"] }).notNull(),
    size: integer("size").notNull().default(0),
    /** The upload it was filled by, which names its contents in R2. */
    revision: text("revision"),
    modifiedAt: integer("modified_at", { mode: "timestamp" }).notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp" }),
    /** The project whose folder it is in, or null for the user's own drive. */
    project: text("project"),
    /** Who put it in the folder of a project, which the user pays for. */
    addedBy: text("added_by").references(() => users.id, {
      onDelete: "no action",
    }),
    /** What it is in the user's Google Drive, or null for contents in R2. */
    googleId: text("google_id"),
  },
  (table) => [
    // Each null is another value in an index, so that one could not hold both.
    uniqueIndex("drive_entry_name")
      .on(table.userId, table.folder, table.name)
      .where(sql`${table.deletedAt} is null and ${table.project} is null`),
    uniqueIndex("drive_entry_project_name")
      .on(table.userId, table.project, table.folder, table.name)
      .where(sql`${table.deletedAt} is null and ${table.project} is not null`),
    index("drive_entry_deleted").on(table.userId, table.deletedAt),
  ],
);

/** Files on their way into a drive, which nobody can see yet. */
export const driveUploads = sqliteTable(
  "drive_upload",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    /** The file it takes the place of, or null for a new one. */
    entry: text("entry"),
    /** The only revision it may take the place of, if it matters. */
    over: text("over"),
    folder: text("folder").notNull(),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    /** R2's own id, for a file of several parts. */
    multipart: text("multipart"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    project: text("project"),
    addedBy: text("added_by").references(() => users.id, {
      onDelete: "no action",
    }),
    /** What it will be in the user's Google Drive, once it is on its way. */
    googleId: text("google_id"),
  },
  (table) => [index("drive_upload_user").on(table.userId)],
);

export const driveParts = sqliteTable(
  "drive_part",
  {
    upload: text("upload")
      .notNull()
      .references(() => driveUploads.id, { onDelete: "cascade" }),
    part: integer("part").notNull(),
    etag: text("etag").notNull(),
  },
  (table) => [primaryKey({ columns: [table.upload, table.part] })],
);

/** The folders at the top, in the Google Drive of who keeps files there. */
export const driveHomes = sqliteTable(
  "drive_home",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    /** The project whose files are in it, or null for the user's own drive. */
    project: text("project"),
    googleId: text("google_id").notNull(),
  },
  (table) => [
    uniqueIndex("drive_home_own")
      .on(table.userId)
      .where(sql`${table.project} is null`),
    uniqueIndex("drive_home_project")
      .on(table.userId, table.project)
      .where(sql`${table.project} is not null`),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  accounts: many(accounts),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
}));

export interface Schema extends Record<string, unknown> {
  transfers: typeof transfers;
  driveEntries: typeof driveEntries;
  driveUploads: typeof driveUploads;
  driveParts: typeof driveParts;
  driveHomes: typeof driveHomes;
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  usersRelations: typeof usersRelations;
  sessionsRelations: typeof sessionsRelations;
  accountsRelations: typeof accountsRelations;
}
