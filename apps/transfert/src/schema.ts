import { relations, sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const users = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull(),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const transfers = sqliteTable("transfer", {
  id: text("id").primaryKey(),
  filename: text("filename").notNull(),
  size: integer("size").notNull(),
  /** Zero-based position within the transfer's file batch. */
  position: integer("position").notNull().default(0),
  /** R2 object key; equals the transfer id for single files, `id/pos` for batches. */
  objectKey: text("object_key").notNull().default(""),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  /** What the files are of. Empty when only their names say it. */
  title: text("title").notNull().default(""),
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
      .references(() => users.id),
    /** The folder it is in, or `root`. */
    folder: text("folder").notNull(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["file", "folder"] }).notNull(),
    size: integer("size").notNull().default(0),
    /** The upload it was filled by, which names its contents in R2. */
    revision: text("revision").notNull().default(""),
    /** In milliseconds, like `File`. */
    modifiedAt: integer("modified_at").notNull(),
    /** Since when it is deleted, in milliseconds. */
    deletedAt: integer("deleted_at"),
    /** The project whose folder it is in, or empty for the user's own drive. */
    project: text("project").notNull().default(""),
    /** Who put it in the folder of a project, which the user pays for. */
    addedBy: text("added_by").notNull().default(""),
  },
  (table) => [
    uniqueIndex("drive_entry_name")
      .on(table.userId, table.project, table.folder, table.name)
      .where(sql`${table.deletedAt} is null`),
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
      .references(() => users.id),
    /** The file it takes the place of, or null for a new one. */
    entry: text("entry"),
    /** The only revision it may take the place of, if it matters. */
    over: text("over"),
    folder: text("folder").notNull(),
    name: text("name").notNull(),
    size: integer("size").notNull(),
    /** R2's own id, for a file of several parts. */
    multipart: text("multipart"),
    createdAt: integer("created_at").notNull(),
    project: text("project").notNull().default(""),
    addedBy: text("added_by").notNull().default(""),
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

export const sessions = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
});

export const accounts = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", {
    mode: "timestamp",
  }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", {
    mode: "timestamp",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const verifications = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const rateLimits = sqliteTable("rate_limits", {
  id: text("id").primaryKey(),
  key: text("key"),
  count: integer("count"),
  lastRequest: integer("last_request", { mode: "number" }),
});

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
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  usersRelations: typeof usersRelations;
  sessionsRelations: typeof sessionsRelations;
  accountsRelations: typeof accountsRelations;
}
