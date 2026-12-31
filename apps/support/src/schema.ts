import type { SiteName } from "@shikanime-studio/sdk/site";
import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sessions, users, verifications };

/** What people wrote about the apps. Who they are is not known. */
export const feedbacks = sqliteTable(
  "feedback",
  {
    id: text("id").primaryKey(),
    /** The app that they wrote about. */
    sentFrom: text("sent_from").notNull().$type<SiteName>(),
    message: text("message").notNull(),
    /** Where they want the answer. Null when they want none. */
    replyEmail: text("reply_email"),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
    /** When someone was through with it. Null until then. */
    doneAt: integer("done_at", { mode: "timestamp" }),
  },
  (table) => [index("feedback_sent").on(table.sentAt)],
);

export interface Schema extends Record<string, unknown> {
  accounts: typeof accounts;
  feedbacks: typeof feedbacks;
  rateLimits: typeof rateLimits;
  sessions: typeof sessions;
  users: typeof users;
  verifications: typeof verifications;
}
