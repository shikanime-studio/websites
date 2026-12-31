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

/** What makes a project a photoshoot. */
export const shoots = sqliteTable("shoot", {
  projectId: text("project_id")
    .primaryKey()
    .references(() => projects.id, { onDelete: "cascade" }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

/** Who is photographed as whom, in the words of whoever wrote it. */
export const shootCharacters = sqliteTable(
  "shoot_character",
  {
    projectId: text("project_id")
      .notNull()
      .references(() => shoots.projectId, { onDelete: "cascade" }),
    /** From 0, in the order that they are shown. */
    position: integer("position").notNull(),
    name: text("name").notNull(),
  },
  (table) => [primaryKey({ columns: [table.projectId, table.position] })],
);

/**
 * Who does what on a shoot. They may have no account: the photographer has to
 * know who comes all the same.
 */
export const shootPeople = sqliteTable(
  "shoot_person",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id")
      .notNull()
      .references(() => shoots.projectId, { onDelete: "cascade" }),
    /** Their id in Accounts, once they are in the project. */
    personId: text("person_id"),
    name: text("name").notNull(),
    task: text("task", {
      enum: ["photographer", "cosplayer", "assistant"],
    }).notNull(),
    /** The one that they have not answered. It knows their address. */
    invitationId: text("invitation_id").references(
      () => projectInvitations.id,
      { onDelete: "set null", onUpdate: "cascade" },
    ),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("shoot_person_project").on(table.projectId),
    index("shoot_person_invitation").on(table.invitationId),
  ],
);

/**
 * What someone shares on the marketplace: an effect or a preset. What it is now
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
 * that wait, that were sent back last or that were accepted keep what is in
 * them.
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
    /** What a preset sets, or null for an effect. */
    settings: text("settings", { mode: "json" }),
    state: text("state", {
      enum: ["waiting", "accepted", "returned", "replaced"],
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
  projectReleases: typeof projectReleases;
  shoots: typeof shoots;
  shootCharacters: typeof shootCharacters;
  shootPeople: typeof shootPeople;
  sharedModules: typeof sharedModules;
  sharedModuleVersions: typeof sharedModuleVersions;
  sharedModuleReports: typeof sharedModuleReports;
}
