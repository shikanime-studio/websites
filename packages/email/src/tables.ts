import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * The emails of the last month, without what they say or where they went. An
 * app that sends some exports this table from its `src/schema.ts`.
 */
export const sentEmails = sqliteTable(
  "sent_email",
  {
    /** Made from what the email is about, which nobody can read from it. */
    id: text("id").primaryKey(),
    /** Whose email it is, by their id in Accounts. It counts for them. */
    accountId: text("account_id").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("sent_email_account").on(table.accountId, table.sentAt),
    index("sent_email_sent").on(table.sentAt),
  ],
);
