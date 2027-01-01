import type {
  Details,
  DetailsChange,
} from "@shikanime-studio/transfert-sdk/details";
import type { Unavailable } from "@shikanime-studio/vfs";
import type { SQL } from "drizzle-orm";
import type { Effect } from "effect";
import type { Stores } from "./stores";
import { Database } from "@shikanime-studio/platform";
import { usualDetails } from "@shikanime-studio/transfert-sdk/details";
import {
  addressesIn,
  isAtHandle,
} from "@shikanime-studio/transfert-sdk/recipients";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { hashPassword } from "better-auth/crypto";
import { and, asc, desc, eq, gt, inArray, isNull, sql, sum } from "drizzle-orm";
import {
  receivedTransfers,
  transferFiles,
  transferHandles,
  transferRecipients,
  transfers,
} from "../schema";
import { inBucket } from "./stores";
import { clearExpired, studioHasRoom } from "./studio-room";
import { expiryDate } from "./transfert";

/** The links, their files, and the contents of these in the bucket. */

export type Transfer = typeof transfers.$inferSelect;
export type TransferFile = typeof transferFiles.$inferSelect;

export type Received = typeof receivedTransfers.$inferSelect;

export type Db = Stores["db"];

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
  /** The bytes that everyone may keep here together. */
  readonly mostOfAll: Effect.Effect<number>;
  /** Whether they made so many just now that the next has to wait. */
  readonly isTooFast: (userId: string) => Effect.Effect<boolean>;
}

interface Named {
  readonly filename: string;
  readonly size: number;
  /** What Boites calls its contents, for a file that stays there. */
  readonly revision?: string | undefined;
}

/** The columns that say where the contents are, or are to come. */
const placeOf = (transfer: string, position: number, revision?: string) =>
  revision === undefined
    ? ({ storedIn: "bucket", objectKey: fileId(transfer, position) } as const)
    : ({ storedIn: "boites", objectKey: revision } as const);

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
  /** The addresses that it is about to go to. */
  readonly recipients?: readonly string[] | undefined;
  /** The request that it answers, and who sends it. */
  readonly answers?: Answers | undefined;
}

export type Answers = Pick<Received, "fileRequestId" | "senderName">;

/** The bytes that the links of someone hold here, not in Boites. */
async function usedBy(db: Db, userId: string): Promise<number> {
  const [used] = await db
    .select({ total: sum(transferFiles.sizeBytes).mapWith(Number) })
    .from(transferFiles)
    .innerJoin(transfers, eq(transfers.id, transferFiles.transferId))
    .where(and(liveOf(userId), inBucket));
  return used?.total ?? 0;
}

/** Why there is no room for the files, or null when there is. */
async function refusalOf(
  store: Stores,
  userId: string,
  files: readonly Named[],
  { most, mostOfAll }: Pick<NewTransfer, "most" | "mostOfAll">,
): Promise<Refused | null> {
  const requested = files
    .filter(({ revision }) => revision === undefined)
    .reduce((total, { size }) => total + size, 0);
  if ((await usedBy(store.db, userId)) + requested > most) return "full";
  return (await studioHasRoom(store, requested, mostOfAll))
    ? null
    : "studioFull";
}

/** From now, to the second. */
function timesOf(days: Details["days"]) {
  const createdAt = new Date();
  const expiresAt = expiryDate(createdAt, days);
  // As the database has it, so that asking again gives the same answer.
  expiresAt.setMilliseconds(0);
  return { createdAt, expiresAt };
}

const detailsRow = async ({ title, message, password }: Details) => ({
  title: title || null,
  message: message || null,
  passwordHash: password === null ? null : await hashPassword(password),
});

const insertFiles = (db: Db, id: string, files: readonly Named[]) => {
  const rows = files.map(({ filename, size, revision }, position) => ({
    transferId: id,
    position,
    filename,
    sizeBytes: size,
    ...placeOf(id, position, revision),
  }));
  return Database.rowsFor(transferFiles, rows).map((some) =>
    db.insert(transferFiles).values(some),
  );
};

const insertRecipients = (db: Db, id: string, written: readonly string[]) =>
  addressesIn(written.join(" ")).addresses.map((address) =>
    isAtHandle(address)
      ? db
          .insert(transferHandles)
          .values({ transferId: id, handle: address.slice(1) })
          .onConflictDoNothing()
      : db
          .insert(transferRecipients)
          .values({ transferId: id, email: address })
          .onConflictDoNothing(),
  );

const insertAnswers = (db: Db, id: string, answers: Answers | undefined) =>
  answers
    ? [db.insert(receivedTransfers).values({ ...answers, transferId: id })]
    : [];

/**
 * Makes room for files behind a new link, and answers its id and its end. Their
 * contents come after.
 */
export async function reserveTransfer(
  store: Stores,
  userId: string,
  files: readonly Named[],
  made: NewTransfer,
): Promise<Refused | Pick<Transfer, "id" | "expiresAt">> {
  const { id = randomTransferId(), details = usualDetails } = made;
  const { sentWith = null, recipients = [], answers } = made;
  const { db } = store;
  await clearExpired(store);
  const refusal = await refusalOf(store, userId, files, made);
  if (refusal) return refusal;
  const times = timesOf(details.days);
  const said = await detailsRow(details);
  await db.batch([
    db.insert(transfers).values({ id, userId, sentWith, ...said, ...times }),
    ...insertFiles(db, id, files),
    ...insertRecipients(db, id, recipients),
    ...insertAnswers(db, id, answers),
  ]);
  return { id, expiresAt: times.expiresAt };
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

export interface TakenTransfer extends Omit<NewTransfer, "id"> {
  readonly id?: string | undefined;
  readonly files: readonly Named[];
}

const holdsSame = (
  id: string,
  kept: readonly TransferFile[],
  files: readonly Named[],
): boolean =>
  kept.length === files.length &&
  kept.every(
    ({ filename, sizeBytes, objectKey }, at) =>
      filename === files[at]?.filename &&
      sizeBytes === files[at].size &&
      objectKey === placeOf(id, at, files[at].revision).objectKey,
  );

/** Who answers a request must not reach another link of who asked. */
const answersSame = (
  received: Received | null,
  answers: Answers | undefined,
): boolean => received?.fileRequestId === answers?.fileRequestId;

/** Whether a link is the one that someone asks for again. */
const isSame = (
  { transfer, received, files }: OpenedTransfer,
  userId: string,
  asked: TakenTransfer,
): boolean =>
  transfer.userId === userId &&
  transfer.sentWith === (asked.sentWith ?? null) &&
  answersSame(received, asked.answers) &&
  holdsSame(transfer.id, files, asked.files);

/** Which files of a link have their contents, by their place in it. */
async function arrivedOf(
  { bucket }: Stores,
  { transfer, files }: OpenedTransfer,
): Promise<number[]> {
  const there = await bucket.keysOf(transfer.id);
  return files
    .filter(({ objectKey }) => there.has(objectKey))
    .map(({ position }) => position);
}

/**
 * The same as `reserveTransfer` for who may ask twice, because the answer got
 * lost: the second time they are told which contents are there already.
 */
export async function takeTransfer(
  store: Stores,
  userId: string,
  { id = randomTransferId(), ...asked }: TakenTransfer,
): Promise<
  | Refused
  | "taken"
  | (Pick<Transfer, "id" | "expiresAt"> & { readonly arrived: number[] })
> {
  const before = await findTransfer(store.db, id);
  if (!before) {
    const made = await reserveTransfer(store, userId, asked.files, {
      ...asked,
      id,
    });
    return typeof made === "string" ? made : { ...made, arrived: [] };
  }
  if (!isSame(before, userId, asked)) return "taken";
  const { expiresAt } = before.transfer;
  return { id, expiresAt, arrived: await arrivedOf(store, before) };
}

/** Everyone that the live links of someone were sent to, in an order. */
async function recipientsOf(db: Db, userId: string) {
  const mine = db
    .select({ id: transfers.id })
    .from(transfers)
    .where(liveOf(userId));
  const [told, emailed] = await db.batch([
    db
      .select()
      .from(transferHandles)
      .where(inArray(transferHandles.transferId, mine))
      .orderBy(asc(transferHandles.handle)),
    db
      .select()
      .from(transferRecipients)
      .where(inArray(transferRecipients.transferId, mine))
      .orderBy(asc(transferRecipients.email)),
  ]);
  return [
    ...told.map(({ handle, ...row }) => ({ ...row, address: `@${handle}` })),
    ...emailed.map(({ email, ...row }) => ({ ...row, address: email })),
  ];
}

/** The live links that someone made, the newest first. */
export async function sentTransfers(db: Db, userId: string) {
  const recipients = await recipientsOf(db, userId);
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
