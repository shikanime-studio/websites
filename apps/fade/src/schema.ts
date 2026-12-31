import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { sql } from "drizzle-orm";
import {
  blob,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sessions, users, verifications };

/** What people share: a name, and who may do what. Its photos are in Boites. */
export const projects = sqliteTable("project", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

/**
 * Who is in a project, by their id in Accounts. Some never opened Fade, and have
 * no row of `user`: other apps could put people in before.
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
 * What someone shares by a link or on the marketplace: an effect or a preset. What it is now
 * is in its versions. The row stays when they take it away, for who has it.
 */
export const sharedModules = sqliteTable(
  "shared_module",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["effect", "preset"] }).notNull(),
    /** How many times it was added, and not by whom. */
    addedCount: integer("added_count").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
    /** Since when its author offers it to nobody. */
    leftAt: integer("left_at", { mode: "timestamp" }),
    /** Since when it is off on every device, by which admin, and why. */
    stoppedAt: integer("stopped_at", { mode: "timestamp" }),
    stoppedBy: text("stopped_by").references(() => users.id, {
      onDelete: "set null",
    }),
    stopReason: text("stop_reason"),
  },
  (table) => [index("shared_module_sent").on(table.userId)],
);

/**
 * A module as it was sent once. An accepted version never changes. Only those
 * that wait, that were sent back last, that were accepted or that are behind a
 * link keep what is in them.
 */
export const sharedModuleVersions = sqliteTable(
  "shared_module_version",
  {
    moduleId: text("module_id")
      .notNull()
      .references(() => sharedModules.id, { onDelete: "cascade" }),
    /** From 1, and never given twice. */
    number: integer("number").notNull(),
    name: text("name").notNull(),
    /** What its author wants to be called. */
    authorName: text("author_name").notNull(),
    about: text("about").notNull(),
    tags: text("tags", { mode: "json" }).notNull(),
    /** The TypeScript of an effect, or null for a preset. */
    source: text("source"),
    /** What a preset sets, or where the sliders of an effect are to show it. */
    settings: text("settings", { mode: "json" }),
    state: text("state", {
      enum: ["waiting", "accepted", "returned", "replaced", "linked"],
    }).notNull(),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
    reviewedAt: integer("reviewed_at", { mode: "timestamp" }),
    reviewedBy: text("reviewed_by").references(() => users.id, {
      onDelete: "set null",
    }),
    /** What its author reads when it is sent back. */
    note: text("note"),
  },
  (table) => [
    primaryKey({ columns: [table.moduleId, table.number] }),
    uniqueIndex("shared_module_version_waiting")
      .on(table.moduleId)
      .where(sql`${table.state} = 'waiting'`),
    index("shared_module_version_state").on(table.state, table.sentAt),
  ],
);

/**
 * A picture that a shared effect draws with, for as long as the source of a
 * kept version names it.
 */
export const sharedModulePictures = sqliteTable(
  "shared_module_picture",
  {
    moduleId: text("module_id")
      .notNull()
      .references(() => sharedModules.id, { onDelete: "cascade" }),
    /** The start of its SHA-256, which is what the source calls it. */
    contentHash: text("content_hash").notNull(),
    contents: blob("contents", { mode: "buffer" }).notNull(),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.moduleId, table.contentHash] }),
    index("shared_module_picture_content").on(table.contentHash),
  ],
);

/** What someone finds wrong with a module, until an admin looked at it. */
export const sharedModuleReports = sqliteTable(
  "shared_module_report",
  {
    moduleId: text("module_id")
      .notNull()
      .references(() => sharedModules.id, { onDelete: "cascade" }),
    reportedBy: text("reported_by")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    reportedAt: integer("reported_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.moduleId, table.reportedBy] })],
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
  sharedModules: typeof sharedModules;
  sharedModuleVersions: typeof sharedModuleVersions;
  sharedModulePictures: typeof sharedModulePictures;
  sharedModuleReports: typeof sharedModuleReports;
}
