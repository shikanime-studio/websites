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

export { accounts, rateLimits, sessions, users, verifications };

/** What people share: a name, and who may do what. Files are Transfert's. */
export const projects = sqliteTable("project", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  /** The app that made it, by its id in Accounts, or null for Fade itself. */
  madeWith: text("made_with"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

/**
 * Who is in a project. Another app can put someone in who never opened Fade, so
 * they are known by their id in Accounts, and not by a row of `user`.
 */
export const projectMembers = sqliteTable(
  "project_member",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** Their id in Accounts. */
    personId: text("person_id").notNull(),
    /** What they are called while Fade does not know them itself. */
    name: text("name").notNull(),
    image: text("image"),
    role: text("role", { enum: ["owner", "editor", "viewer"] }).notNull(),
    joinedAt: integer("joined_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.projectId, table.personId] }),
    uniqueIndex("project_member_owner")
      .on(table.projectId)
      .where(sql`${table.role} = 'owner'`),
    index("project_member_projects").on(table.personId),
  ],
);

/**
 * Someone who was asked into a project by their address, and did not answer
 * yet. The answer removes the row, so one that is there is still open.
 */
export const projectInvitations = sqliteTable(
  "project_invitation",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    /** In small letters, as `user.email` is compared. */
    email: text("email").notNull(),
    role: text("role", { enum: ["editor", "viewer"] }).notNull(),
    invitedBy: text("invited_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("project_invitation_address").on(table.projectId, table.email),
    index("project_invitation_email").on(table.email),
  ],
);

/**
 * Photos of a project that were sent with a link. The photos are Transfert's,
 * under the same id, and the row goes once the link has ended.
 */
export const projectReleases = sqliteTable(
  "project_release",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    transferId: text("transfer_id").notNull(),
    /** What the sender counts and calls it. */
    number: integer("number").notNull(),
    name: text("name"),
    photoCount: integer("photo_count").notNull(),
    /** Their id in Accounts, and their name while Fade knows no other. */
    senderId: text("sender_id").notNull(),
    senderName: text("sender_name").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.transferId] })],
);

export interface Schema extends Record<string, unknown> {
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  projects: typeof projects;
  projectMembers: typeof projectMembers;
  projectInvitations: typeof projectInvitations;
  projectReleases: typeof projectReleases;
}
