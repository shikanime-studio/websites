import type {
  Details,
  DetailsChange,
} from "@shikanime-studio/transfert-sdk/details";
import type { Unavailable } from "@shikanime-studio/vfs";
import type { SQL } from "drizzle-orm";
import type { Effect } from "effect";
import type { DriveFiles } from "./drive/drive-store";
import { usualDetails } from "@shikanime-studio/transfert-sdk/details";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { hashPassword } from "better-auth/crypto";
import { and, asc, desc, eq, gt, inArray, isNull, sql, sum } from "drizzle-orm";
import {
  receivedTransfers,
  transferFiles,
  transferRecipients,
  transfers,
} from "../schema";
import { clearExpired, studioHasRoom } from "./studio-room";
import { expiryDate } from "./transfert";

/** The links, their files, and the contents of these in the bucket. */

export type Transfer = typeof transfers.$inferSelect;
export type TransferFile = typeof transferFiles.$inferSelect;

export type Received = typeof receivedTransfers.$inferSelect;

export type Db = DriveFiles["db"];

const isLive = () => gt(transfers.expiresAt, new Date());

/** The links that someone made, and that still work. */
export const liveOf = (userId: SQL | string) =>
  and(eq(transfers.userId, userId), isLive());

/** Where file `position` of a transfer is, in addresses and in the bucket. */
export const fileId = (transfer: string, position: number): string =>
  `${transfer}/${String(position)}`;

/** What holds for all the links of a person, by their id in this app. */
export interface SendingRules {
  /** The bytes that those that still work may hold. */
  readonly mostFor: (userId: string) => Effect.Effect<number, Unavailable>;
  /** The bytes that everyone may keep here together, in links and drives. */
  readonly mostOfAll: Effect.Effect<number>;
  /** Whether they made so many just now that the next has to wait. */
  readonly isTooFast: (userId: string) => Effect.Effect<boolean>;
}

interface Named {
  readonly filename: string;
  readonly size: number;
}

/** The sender has no room left, or everyone together has none. */
type Refused = "full" | "studioFull";

export interface NewTransfer {
  /** The bytes that all their live links may hold. */
  readonly most: number;
  /** The bytes that everyone may keep. */
  readonly mostOfAll: number;
  readonly id?: string;
  readonly details?: Details | undefined;
  readonly sentWith?: string | null;
  readonly recipients?: readonly string[] | undefined;
  /** The request that it answers, and who sends it. */
  readonly answers?: Answers | undefined;
}

export type Answers = Pick<Received, "fileRequestId" | "senderName">;

/**
 * Makes room for files behind a new link, and answers its id and its end. Their
 * contents come after.
 */
export async function reserveTransfer(
  store: DriveFiles,
  userId: string,
  files: readonly Named[],
  {
    most,
    mostOfAll,
    id = randomTransferId(),
    details: { title, message, password, days } = usualDetails,
    sentWith = null,
    recipients = [],
    answers,
  }: NewTransfer,
): Promise<Refused | Pick<Transfer, "id" | "expiresAt">> {
  const { db } = store;
  await clearExpired(store);
  const [used] = await db
    .select({ total: sum(transferFiles.sizeBytes).mapWith(Number) })
    .from(transferFiles)
    .innerJoin(transfers, eq(transfers.id, transferFiles.transferId))
    .where(liveOf(userId));
  const requested = files.reduce((total, { size }) => total + size, 0);
  if ((used?.total ?? 0) + requested > most) return "full";
  if (!(await studioHasRoom(store, requested, mostOfAll))) return "studioFull";
  const now = new Date();
  const expiresAt = expiryDate(now, days);
  // As the database has it, so that asking again gives the same answer.
  expiresAt.setMilliseconds(0);
  const rows = files.map(({ filename, size }, position) => ({
    transferId: id,
    position,
    filename,
    sizeBytes: size,
    objectKey: fileId(id, position),
  }));
  await db.batch([
    db.insert(transfers).values({
      id,
      userId,
      title: title || null,
      message: message || null,
      passwordHash: password === null ? null : await hashPassword(password),
      sentWith,
      createdAt: now,
      expiresAt,
    }),
    // D1 takes 100 values in a statement, and a row has five.
    ...Array.from({ length: Math.ceil(rows.length / 20) }, (_, at) =>
      db.insert(transferFiles).values(rows.slice(at * 20, at * 20 + 20)),
    ),
    ...recipients.map((email) =>
      db
        .insert(transferRecipients)
        .values({ transferId: id, email })
        .onConflictDoNothing(),
    ),
    ...(answers
      ? [db.insert(receivedTransfers).values({ ...answers, transferId: id })]
      : []),
  ]);
  return { id, expiresAt };
}

export interface OpenedTransfer {
  readonly transfer: Transfer;
  readonly files: readonly TransferFile[];
  /** Null for a link that its owner made. */
  readonly received: Received | null;
}

/** A link that still works, with its files in their order. */
export async function findTransfer(
  db: Db,
  id: string,
): Promise<OpenedTransfer | null> {
  const [found, files, received] = await db.batch([
    db
      .select()
      .from(transfers)
      .where(and(eq(transfers.id, id), isLive())),
    db
      .select()
      .from(transferFiles)
      .where(eq(transferFiles.transferId, id))
      .orderBy(asc(transferFiles.position)),
    db
      .select()
      .from(receivedTransfers)
      .where(eq(receivedTransfers.transferId, id)),
  ]);
  const [transfer] = found;
  return transfer ? { transfer, files, received: received[0] ?? null } : null;
}

/**
 * The same as `reserveTransfer` for who may ask twice, because the answer got
 * lost: the second time they are told which contents are there already.
 */
export async function takeTransfer(
  store: DriveFiles,
  userId: string,
  {
    id = randomTransferId(),
    files,
    details,
    recipients,
    sentWith = null,
    answers,
    most,
    mostOfAll,
  }: {
    readonly id?: string | undefined;
    readonly files: readonly Named[];
    readonly details?: Details | undefined;
    readonly recipients?: readonly string[] | undefined;
    /** The app that sends them, or null for this site. */
    readonly sentWith?: string | null;
    readonly answers?: Answers | undefined;
    readonly most: number;
    readonly mostOfAll: number;
  },
): Promise<
  | Refused
  | "taken"
  | {
      readonly id: string;
      readonly arrived: number[];
      readonly expiresAt: Date;
    }
> {
  const { bucket, db } = store;
  const before = await findTransfer(db, id);
  if (!before) {
    const made = await reserveTransfer(store, userId, files, {
      id,
      details,
      recipients,
      sentWith,
      answers,
      most,
      mostOfAll,
    });
    return typeof made === "string" ? made : { ...made, arrived: [] };
  }
  const isSame =
    before.transfer.userId === userId &&
    before.transfer.sentWith === sentWith &&
    // Who answers a request must not reach another link of who asked.
    (before.received?.fileRequestId ?? null) ===
      (answers?.fileRequestId ?? null) &&
    (before.received === null) === (answers === undefined) &&
    before.files.length === files.length &&
    before.files.every(
      ({ filename, sizeBytes }, at) =>
        filename === files[at]?.filename && sizeBytes === files[at].size,
    );
  if (!isSame) return "taken";
  const { objects } = await bucket.list({ prefix: `${id}/` });
  const there = new Set(objects.map(({ key }) => key));
  return {
    id,
    expiresAt: before.transfer.expiresAt,
    arrived: before.files.flatMap(({ objectKey, position }) =>
      there.has(objectKey) ? [position] : [],
    ),
  };
}

/** The live links that someone made, the newest first. */
export async function sentTransfers(db: Db, userId: string) {
  const mine = db
    .select({ id: transfers.id })
    .from(transfers)
    .where(liveOf(userId));
  const recipients = await db
    .select()
    .from(transferRecipients)
    .where(inArray(transferRecipients.transferId, mine))
    .orderBy(asc(transferRecipients.email));
  const rows = await db
    .select({
      transfer: transfers,
      sizeBytes: sum(transferFiles.sizeBytes).mapWith(Number),
      fileCount: sql<number>`count(*)`,
      // SQLite takes the other columns from the row that has the least.
      firstPosition: sql<number>`min(${transferFiles.position})`,
      filename: transferFiles.filename,
    })
    .from(transfers)
    .innerJoin(transferFiles, eq(transferFiles.transferId, transfers.id))
    .leftJoin(receivedTransfers, eq(receivedTransfers.transferId, transfers.id))
    .where(and(liveOf(userId), isNull(receivedTransfers.transferId)))
    .groupBy(transfers.id)
    .orderBy(desc(transfers.createdAt), asc(transfers.id));
  return rows.map((row) => ({
    ...row,
    recipients: recipients.filter(
      ({ transferId }) => transferId === row.transfer.id,
    ),
  }));
}

/** Changes what is said of a link, and answers whether it was there. */
export async function changeTransfer(
  db: Db,
  userId: string,
  id: string,
  { title, message, password, days }: DetailsChange,
): Promise<boolean> {
  const now = new Date();
  const change = {
    ...(title === undefined ? {} : { title: title || null }),
    ...(message === undefined ? {} : { message: message || null }),
    ...(password === undefined
      ? {}
      : {
          passwordHash: password === null ? null : await hashPassword(password),
        }),
    ...(days === undefined ? {} : { expiresAt: expiryDate(now, days) }),
  };
  const mine = and(eq(transfers.id, id), liveOf(userId));
  const changed =
    Object.keys(change).length === 0
      ? await db.select({ id: transfers.id }).from(transfers).where(mine)
      : await db
          .update(transfers)
          .set(change)
          .where(mine)
          .returning({ id: transfers.id });
  return changed.length > 0;
}

/** Counts a download, and answers how many there were before it. */
export async function countDownload(db: Db, id: string): Promise<number> {
  const [counted] = await db
    .update(transfers)
    .set({ downloadCount: sql`${transfers.downloadCount} + 1` })
    .where(eq(transfers.id, id))
    .returning({ downloadCount: transfers.downloadCount });
  return (counted?.downloadCount ?? 1) - 1;
}

/** The sender has seen how often their links were used. */
export async function seeDownloads(db: Db, userId: string): Promise<void> {
  await db
    .update(transfers)
    .set({ downloadSeenCount: sql`${transfers.downloadCount}` })
    .where(eq(transfers.userId, userId));
}
