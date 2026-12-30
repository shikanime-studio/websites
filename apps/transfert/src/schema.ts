import { sentEmails } from "@shikanime-studio/email/tables";
import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { EmailOutcome } from "@shikanime-studio/transfert-sdk/recipients";
import { relations, sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sentEmails, sessions, users, verifications };

/** Files behind one link. */
export const transfers = sqliteTable(
  "transfer",
  {
    /** What the link ends in. Whoever knows it can ask for the files. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    /** What the files are of. Null when only their names say it. */
    title: text("title"),
    /** What the sender says to who gets the files. */
    message: text("message"),
    /** Null when the link is all it takes to get the files. */
    passwordHash: text("password_hash"),
    /** The app that sent them for this person, or null for this site itself. */
    sentWith: text("sent_with"),
    downloadCount: integer("download_count").notNull().default(0),
    /** The downloads that the sender has already seen on the home page. */
    downloadSeenCount: integer("download_seen_count").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("transfer_sent").on(table.userId, table.expiresAt)],
);

export const transferFiles = sqliteTable(
  "transfer_file",
  {
    transferId: text("transfer_id")
      .notNull()
      .references(() => transfers.id, { onDelete: "cascade" }),
    /** Zero-based, in the order that the sender chose them. */
    position: integer("position").notNull(),
    filename: text("filename").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    /** What its contents are called in R2. */
    objectKey: text("object_key").notNull(),
  },
  (table) => [primaryKey({ columns: [table.transferId, table.position] })],
);

/** Who the sender had a link emailed to, as long as it is there. */
export const transferRecipients = sqliteTable(
  "transfer_recipient",
  {
    transferId: text("transfer_id")
      .notNull()
      .references(() => transfers.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    /** How that went, the last time that it was tried. */
    outcome: text("outcome", { enum: EmailOutcome.literals })
      .notNull()
      .default("waiting"),
  },
  (table) => [primaryKey({ columns: [table.transferId, table.email] })],
);

/** A link where anyone can send files to who made it. */
export const fileRequests = sqliteTable(
  "file_request",
  {
    /** What the link ends in. Whoever knows it can send files. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "no action" }),
    /** What the files are for. */
    title: text("title").notNull(),
    message: text("message"),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("file_request_made").on(table.userId, table.expiresAt)],
);

/** What came by a request: a transfer of who asked, that someone else sent. */
export const receivedTransfers = sqliteTable(
  "received_transfer",
  {
    transferId: text("transfer_id")
      .primaryKey()
      .references(() => transfers.id, { onDelete: "cascade" }),
    /** Null when the request was closed, or is over. */
    fileRequestId: text("file_request_id").references(() => fileRequests.id, {
      onDelete: "set null",
    }),
    /** What they call themselves. Nobody checked it. */
    senderName: text("sender_name").notNull(),
    /** Null as long as some of the files are still on their way. */
    arrivedAt: integer("arrived_at", { mode: "timestamp" }),
  },
  (table) => [index("received_transfer_request").on(table.fileRequestId)],
);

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
  transferFiles: typeof transferFiles;
  transferRecipients: typeof transferRecipients;
  fileRequests: typeof fileRequests;
  receivedTransfers: typeof receivedTransfers;
  sentEmails: typeof sentEmails;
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
