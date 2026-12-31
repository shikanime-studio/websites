import type { SiteName } from "@shikanime-studio/sdk/site";
import type {
  HelperType,
  SideType,
  TicketLineType,
  TicketStateType,
  TicketType,
} from "@shikanime-studio/support-sdk/contract";
import type { SQL } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema } from "../../schema";
import type { TicketPolicy } from "../policy";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { NoAccount, NoTicket } from "@shikanime-studio/support-sdk/contract";
import { FeedbackFull } from "@shikanime-studio/support-sdk/feedback";
import { and, asc, count, desc, eq, gt, lt, sql } from "drizzle-orm";
import { Duration, Effect } from "effect";
import { ticketMessages, tickets } from "../../schema";

/** D1, or the database of the tests. */
export type Db = BaseSQLiteDatabase<"async", unknown, Schema>;

/** Who opens a ticket. */
export type Writer =
  | {
      readonly _tag: "Account";
      /** Their id in Accounts. */
      readonly id: string;
      readonly name: string;
    }
  /** Null when they want no answer. */
  | { readonly _tag: "Stranger"; readonly replyEmail: string | null };

export interface Written {
  readonly app: SiteName;
  readonly message: string;
  readonly writer: Writer;
}

/** When something happens, and what of the policy of Support it follows. */
type Following<Name extends keyof TicketPolicy = never> = Pick<
  TicketPolicy,
  Name
> & { readonly now: Date };

const before = (now: Date, span: Duration.Duration) =>
  new Date(now.getTime() - Duration.toMillis(span));

/** The first line of a message, for a list. */
export const titleOf = (
  message: string,
  { longestTitle }: Pick<TicketPolicy, "longestTitle">,
): string => {
  const [line = ""] = message.trim().split("\n");
  const letters = Array.from(line.trim());
  return letters.length > longestTitle
    ? `${letters
        .slice(0, longestTitle - 1)
        .join("")
        .trimEnd()}…`
    : letters.join("");
};

/** Opens a ticket, unless too many were lately. Gives its id. */
export const openTicket = Effect.fn("openTicket")(function* (
  db: Db,
  { app, message, writer }: Written,
  {
    now,
    keptFor,
    countedOver,
    mostOpened,
  }: Following<"keptFor" | "countedOver" | "mostOpened">,
) {
  const [lately] = yield* Effect.promise(() =>
    db
      .select({ count: count() })
      .from(tickets)
      .where(gt(tickets.openedAt, before(now, countedOver))),
  );
  if ((lately?.count ?? 0) >= mostOpened) return yield* new FeedbackFull();
  const id = crypto.randomUUID();
  const name = writer._tag === "Account" ? writer.name : null;
  yield* Effect.promise(async () => {
    await db.delete(tickets).where(lt(tickets.changedAt, before(now, keptFor)));
    await db.insert(tickets).values({
      id,
      sentFrom: app,
      writerAccountId: writer._tag === "Account" ? writer.id : null,
      writerName: name,
      replyEmail: writer._tag === "Stranger" ? writer.replyEmail : null,
      state: "open",
      openedAt: now,
      changedAt: now,
    });
    // The first message has the id of its ticket, which is how a list finds it.
    await db.insert(ticketMessages).values({
      ...{ id, ticketId: id, side: "writer" as const },
      ...{ authorName: name, message, sentAt: now },
    });
  });
  return id;
});

const helperOf = (id: string | null, name: string | null): HelperType | null =>
  id === null ? null : { id, name: name ?? "" };

/** What a list needs to know. */
type Listing = Pick<TicketPolicy, "mostShown" | "longestTitle">;

/** The tickets for which something holds, the last changed first. */
const linesWhere = async (
  db: Db,
  where: SQL | undefined,
  { mostShown, longestTitle }: Listing,
): Promise<TicketLineType[]> => {
  const rows = await db
    .select({
      id: tickets.id,
      app: tickets.sentFrom,
      message: ticketMessages.message,
      state: tickets.state,
      writer: tickets.writerName,
      helperId: tickets.helperAccountId,
      helperName: tickets.helperName,
      changedAt: tickets.changedAt,
    })
    .from(tickets)
    .innerJoin(ticketMessages, eq(ticketMessages.id, tickets.id))
    .where(where)
    // Within a second, the one that came last.
    .orderBy(desc(tickets.changedAt), sql`${tickets}.rowid desc`)
    .limit(mostShown);
  return rows.map(({ message, helperId, helperName, changedAt, ...line }) => ({
    ...line,
    title: titleOf(message, { longestTitle }),
    helper: helperOf(helperId, helperName),
    changedAt: changedAt.getTime(),
  }));
};

/** What someone opened, by their id in Accounts. */
export const listOwn = (db: Db, writer: string, options: Listing) =>
  linesWhere(db, eq(tickets.writerAccountId, writer), options);

/** What everyone opened. `helper` is an id in Accounts, or null for nobody. */
export const listAll = (
  db: Db,
  {
    state,
    helper,
  }: { state: TicketStateType; helper?: string | null | undefined },
  options: Listing,
) =>
  linesWhere(
    db,
    and(
      eq(tickets.state, state),
      helper === undefined
        ? undefined
        : helper === null
          ? sql`${tickets.helperAccountId} is null`
          : eq(tickets.helperAccountId, helper),
    ),
    options,
  );

/**
 * Which ticket someone may open: any as a helper, and as who wrote it only
 * their own, which `writer` says.
 */
export type Opened =
  | { readonly id: string; readonly as: "helper" }
  | { readonly id: string; readonly as: "writer"; readonly writer: string };

/** The row of a ticket, for who may open it. */
const openedRow = Effect.fnUntraced(function* (db: Db, opened: Opened) {
  const [row] = yield* Effect.promise(() =>
    db.select().from(tickets).where(eq(tickets.id, opened.id)),
  );
  // Which of the two is wrong is not for who asks.
  if (
    row === undefined ||
    (opened.as === "writer" && row.writerAccountId !== opened.writer)
  ) {
    return yield* new NoTicket();
  }
  return row;
});

/** A ticket with all that was written in it. */
export const readTicket = Effect.fn("readTicket")(function* (
  db: Db,
  opened: Opened,
  options: Pick<TicketPolicy, "longestTitle">,
) {
  const row = yield* openedRow(db, opened);
  const messages = yield* Effect.promise(() =>
    db
      .select()
      .from(ticketMessages)
      .where(eq(ticketMessages.ticketId, row.id))
      .orderBy(asc(ticketMessages.sentAt), sql`${ticketMessages}.rowid`),
  );
  const ticket: TicketType = {
    id: row.id,
    app: row.sentFrom,
    title: titleOf(messages[0]?.message ?? "", options),
    state: row.state,
    writer: row.writerName,
    helper: helperOf(row.helperAccountId, row.helperName),
    changedAt: row.changedAt.getTime(),
    reach:
      row.writerAccountId !== null
        ? { _tag: "Account" }
        : row.replyEmail !== null
          ? { _tag: "Email", email: row.replyEmail }
          : { _tag: "Nowhere" },
    messages: messages.map(({ id, side, authorName, message, sentAt }) => ({
      ...{ id, side, message },
      author: authorName,
      sentAt: sentAt.getTime(),
    })),
  };
  return { ticket, writer: row.writerAccountId };
});

/** Writes in a ticket. The turn is then with the other side. */
export const answerTicket = Effect.fn("answerTicket")(function* (
  db: Db,
  opened: Opened,
  { author, message }: { author: HelperType; message: string },
  {
    now,
    countedOver,
    mostWritten,
    longestTitle,
  }: Following<"countedOver" | "mostWritten" | "longestTitle">,
) {
  const { ticket, writer } = yield* readTicket(db, opened, { longestTitle });
  const side: SideType = opened.as;
  if (side === "helper" && writer === null) return yield* new NoAccount();
  const since = before(now, countedOver).getTime();
  const written = ticket.messages.filter(
    (one) => one.side === "writer" && one.sentAt > since,
  );
  if (side === "writer" && written.length >= mostWritten) {
    return yield* new TooFast();
  }
  // Who answers first looks after it, until someone says otherwise.
  const helper = side === "helper" ? (ticket.helper ?? author) : ticket.helper;
  yield* Effect.promise(async () => {
    await db.insert(ticketMessages).values({
      ...{ id: crypto.randomUUID(), ticketId: ticket.id, side },
      ...{ authorName: author.name, message, sentAt: now },
    });
    await db
      .update(tickets)
      .set({
        state: side === "helper" ? "answered" : "open",
        helperAccountId: helper?.id ?? null,
        helperName: helper?.name ?? null,
        changedAt: now,
      })
      .where(eq(tickets.id, ticket.id));
  });
  return { ...ticket, helper, writerId: writer };
});

/** Closes a ticket, or opens it again. */
export const settleTicket = Effect.fn("settleTicket")(function* (
  db: Db,
  opened: Opened,
  state: "open" | "closed",
  { now }: Following,
) {
  const { id } = yield* openedRow(db, opened);
  yield* Effect.promise(() =>
    db.update(tickets).set({ state, changedAt: now }).where(eq(tickets.id, id)),
  );
});

/** Says who looks after a ticket, or nobody. */
export const assignTicket = Effect.fn("assignTicket")(function* (
  db: Db,
  id: string,
  helper: HelperType | null,
  options: Pick<TicketPolicy, "longestTitle">,
) {
  const { ticket } = yield* readTicket(db, { id, as: "helper" }, options);
  yield* Effect.promise(() =>
    db
      .update(tickets)
      .set({
        helperAccountId: helper?.id ?? null,
        helperName: helper?.name ?? null,
      })
      .where(eq(tickets.id, id)),
  );
  return ticket;
});
