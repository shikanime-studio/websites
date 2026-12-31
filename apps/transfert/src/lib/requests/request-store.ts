import type { Lifetime } from "@shikanime-studio/transfert-sdk/details";
import type { DriveFiles } from "../drive/drive-store";
import type { Db } from "../transfer-store";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import {
  and,
  count,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  lte,
  sum,
} from "drizzle-orm";
import {
  fileRequests,
  receivedTransfers,
  transferFiles,
  transfers,
  users,
} from "../../schema";
import { findTransfer, liveOf } from "../transfer-store";
import { expiryDate } from "../transfert";

/** The requests for files, and what came by them. */

/** How long files stay that came by a request, once they are all there. */
export const KeptInDays: Lifetime = 30;

/** Enough to send them, for files that may never be whole. */
export const UnfinishedInDays: Lifetime = 1;

const isOpen = () => gt(fileRequests.expiresAt, new Date());

export async function makeRequest(
  db: Db,
  userId: string,
  {
    title,
    message,
    days,
  }: {
    readonly title: string;
    readonly message: string;
    readonly days: Lifetime;
  },
): Promise<string> {
  const id = randomTransferId();
  const now = new Date();
  await db.batch([
    // Nothing else deletes them.
    db.delete(fileRequests).where(lte(fileRequests.expiresAt, now)),
    db.insert(fileRequests).values({
      id,
      userId,
      title,
      message: message || null,
      createdAt: now,
      expiresAt: expiryDate(now, days),
    }),
  ]);
  return id;
}

export async function closeRequest(
  db: Db,
  userId: string,
  id: string,
): Promise<void> {
  await db
    .delete(fileRequests)
    .where(and(eq(fileRequests.id, id), eq(fileRequests.userId, userId)));
}

/** A request that still takes files, and who made it. */
export async function findRequest(db: Db, id: string) {
  const [found] = await db
    .select({ request: fileRequests, from: users.name })
    .from(fileRequests)
    .innerJoin(users, eq(users.id, fileRequests.userId))
    .where(and(eq(fileRequests.id, id), isOpen()));
  return found ?? null;
}

/** The open requests of someone, and what came by any, the newest first. */
export async function requestsOf(db: Db, userId: string) {
  const [requests, received] = await db.batch([
    db
      .select({
        request: fileRequests,
        // It counts no null, which is what is still on its way.
        answerCount: count(receivedTransfers.arrivedAt),
      })
      .from(fileRequests)
      .leftJoin(
        receivedTransfers,
        eq(receivedTransfers.fileRequestId, fileRequests.id),
      )
      .where(and(eq(fileRequests.userId, userId), isOpen()))
      .groupBy(fileRequests.id)
      .orderBy(desc(fileRequests.createdAt), fileRequests.id),
    db
      .select({
        transfer: transfers,
        senderName: receivedTransfers.senderName,
        fileCount: count(),
        sizeBytes: sum(transferFiles.sizeBytes).mapWith(Number),
      })
      .from(receivedTransfers)
      .innerJoin(transfers, eq(transfers.id, receivedTransfers.transferId))
      .innerJoin(transferFiles, eq(transferFiles.transferId, transfers.id))
      .where(and(liveOf(userId), isNotNull(receivedTransfers.arrivedAt)))
      .groupBy(transfers.id)
      .orderBy(desc(receivedTransfers.arrivedAt), transfers.id),
  ]);
  return { requests, received };
}

/**
 * Hands files over to who asked, if all of them are there. Answers what to tell
 * them, or null when they were told already or when files are missing.
 */
export async function handOver(
  { db, bucket }: DriveFiles,
  id: string,
): Promise<
  | "missing"
  | ({ readonly userId: string; readonly isNew: boolean } & {
      readonly title: string;
      readonly from: string;
    })
> {
  const found = await findTransfer(db, id);
  if (!found?.received) return "missing";
  const { transfer, files, received } = found;
  const { objects } = await bucket.list({ prefix: `${id}/` });
  const there = new Set(objects.map(({ key }) => key));
  if (!files.every(({ objectKey }) => there.has(objectKey))) return "missing";
  const now = new Date();
  // Only the first of two at once finds it as it was.
  const [arrived] = await db.batch([
    db
      .update(receivedTransfers)
      .set({ arrivedAt: now })
      .where(
        and(
          eq(receivedTransfers.transferId, id),
          isNull(receivedTransfers.arrivedAt),
        ),
      )
      .returning({ id: receivedTransfers.transferId }),
    ...(received.arrivedAt === null
      ? [
          db
            .update(transfers)
            .set({ expiresAt: expiryDate(now, KeptInDays) })
            .where(eq(transfers.id, id)),
        ]
      : []),
  ]);
  return {
    userId: transfer.userId,
    isNew: arrived.length > 0,
    title: transfer.title ?? "",
    from: received.senderName,
  };
}
