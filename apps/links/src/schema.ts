import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sessions, users, verifications };

/** What someone says of themselves over their links. */
export const pages = sqliteTable("page", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /**
   * A copy of the one in Accounts, which decides. It finds the page while
   * Accounts does not answer.
   */
  handle: text("handle").unique(),
  about: text("about"),
});

/** One link of someone's page. */
export const pageLinks = sqliteTable(
  "page_link",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    targetUrl: text("target_url").notNull(),
    /** Its place among the others, from the top. There can be gaps. */
    position: integer("position").notNull(),
    addedAt: integer("added_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("page_link_target").on(table.userId, table.targetUrl),
    index("page_link_position").on(table.userId, table.position),
  ],
);

/** What Sorties last said of a link that opens a sortie. */
export const linkSorties = sqliteTable("page_link_sortie", {
  linkId: text("link_id")
    .primaryKey()
    .references(() => pageLinks.id, { onDelete: "cascade" }),
  /** The end of the sortie's link. */
  shareToken: text("share_token").notNull(),
  /** A day, or a time on the clock of `timezone`: "YYYY-MM-DDTHH:mm". */
  startsLocal: text("starts_local"),
  timezone: text("timezone").notNull(),
  /** From then on nobody else sees the link. Null until there is a date. */
  overAt: integer("over_at", { mode: "timestamp" }),
  readAt: integer("read_at", { mode: "timestamp" }).notNull(),
});

export interface Schema extends Record<string, unknown> {
  accounts: typeof accounts;
  linkSorties: typeof linkSorties;
  pageLinks: typeof pageLinks;
  pages: typeof pages;
  rateLimits: typeof rateLimits;
  sessions: typeof sessions;
  users: typeof users;
  verifications: typeof verifications;
}
