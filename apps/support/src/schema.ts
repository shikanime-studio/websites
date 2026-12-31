import type { SiteName } from "@shikanime-studio/sdk/site";
import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/foundation/auth/tables";
import { Side, TicketState } from "@shikanime-studio/support-sdk/contract";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export { accounts, rateLimits, sessions, users, verifications };

/** What someone wrote to the studio, and what became of it. */
export const tickets = sqliteTable(
  "ticket",
  {
    id: text("id").primaryKey(),
    /** The app that it is about, or `support` for the whole studio. */
    sentFrom: text("sent_from").notNull().$type<SiteName>(),
    /** Who wrote it, by their id in Accounts. Null without an account. */
    writerAccountId: text("writer_account_id"),
    writerName: text("writer_name"),
    /** Where they want the answer. Only without an account. */
    replyEmail: text("reply_email"),
    /** `open` waits for the studio, and `answered` for who wrote it. */
    state: text("state", { enum: TicketState.literals }).notNull(),
    /** Who looks after it, by their id in Accounts. */
    helperAccountId: text("helper_account_id"),
    helperName: text("helper_name"),
    openedAt: integer("opened_at", { mode: "timestamp" }).notNull(),
    /** When something was last written or changed. */
    changedAt: integer("changed_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("ticket_state").on(table.state, table.changedAt),
    index("ticket_writer").on(table.writerAccountId, table.changedAt),
    index("ticket_changed").on(table.changedAt),
    index("ticket_opened").on(table.openedAt),
  ],
);

/** One message of a ticket. The first is what it was opened with. */
export const ticketMessages = sqliteTable(
  "ticket_message",
  {
    id: text("id").primaryKey(),
    ticketId: text("ticket_id")
      .notNull()
      .references(() => tickets.id, { onDelete: "cascade" }),
    /** Whether who opened it wrote this, or a helper. */
    side: text("side", { enum: Side.literals }).notNull(),
    /** Their name then. Null without an account. */
    authorName: text("author_name"),
    message: text("message").notNull(),
    sentAt: integer("sent_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [index("ticket_message_ticket").on(table.ticketId, table.sentAt)],
);

export interface Schema extends Record<string, unknown> {
  accounts: typeof accounts;
  rateLimits: typeof rateLimits;
  sessions: typeof sessions;
  ticketMessages: typeof ticketMessages;
  tickets: typeof tickets;
  users: typeof users;
  verifications: typeof verifications;
}
