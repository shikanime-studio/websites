import { sentEmails } from "@shikanime-studio/email/tables";
import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { EmailOutcome } from "@shikanime-studio/transfert-sdk/recipients";
import { relations } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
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
    /** Our own bucket, or the sender's files in Boites. */
    storedIn: text("stored_in", { enum: ["bucket", "boites"] })
      .notNull()
      .default("bucket"),
    /** What its contents are called there. In Boites, that is a revision. */
    objectKey: text("object_key").notNull(),
  },
  (table) => [primaryKey({ columns: [table.transferId, table.position] })],
);

/** What Boites keeps for a link, until this app lets go of it. */
export const boitesKeeps = sqliteTable("boites_keep", {
  transferId: text("transfer_id")
    .primaryKey()
    // Or nobody would know any more what to let go of.
    .references(() => transfers.id, { onDelete: "restrict" }),
  /** The id that Boites keeps the files under. */
  keepId: text("keep_id").notNull(),
  boxId: text("box_id").notNull(),
});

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

/** Who the sender had told of a link by their handle, as long as it is there. */
export const transferHandles = sqliteTable(
  "transfer_handle",
  {
    transferId: text("transfer_id")
      .notNull()
      .references(() => transfers.id, { onDelete: "cascade" }),
    /** As it was written. Who has it may have another one by now. */
    handle: text("handle").notNull(),
    /** How that went, the last time that it was tried. */
    outcome: text("outcome", { enum: EmailOutcome.literals })
      .notNull()
      .default("waiting"),
  },
  (table) => [primaryKey({ columns: [table.transferId, table.handle] })],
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
  boitesKeeps: typeof boitesKeeps;
  transferRecipients: typeof transferRecipients;
  transferHandles: typeof transferHandles;
  fileRequests: typeof fileRequests;
  receivedTransfers: typeof receivedTransfers;
  sentEmails: typeof sentEmails;
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  usersRelations: typeof usersRelations;
  sessionsRelations: typeof sessionsRelations;
  accountsRelations: typeof accountsRelations;
}
