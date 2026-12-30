import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/app/auth/tables";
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

export interface Schema extends Record<string, unknown> {
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
  projects: typeof projects;
  projectMembers: typeof projectMembers;
}
