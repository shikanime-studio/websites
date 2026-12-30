import type { Unavailable } from "@shikanime-studio/vfs";
import type { Effect } from "effect";
import type { DriveFiles } from "./drive/drive-store";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { transfers } from "../schema";
import { ofTransfer } from "./transfer-id";
import { expiryDate, randomTransferId } from "./transfert";

/** The files that someone sent, and that did not expire. */
export const liveRows = (userId: string) =>
  and(eq(transfers.userId, userId), gt(transfers.expiresAt, new Date()));

/** Where file `position` of a transfer is, as a row and in the bucket. */
export const fileId = (transfer: string, position: number): string =>
  `${transfer}/${String(position)}`;

/** What holds for all the links of a person, by their id in this app. */
export interface SendingRules {
  /** The bytes that those that still work may hold. */
  readonly mostFor: (userId: string) => Effect.Effect<number, Unavailable>;
  /** Whether they made so many just now that the next has to wait. */
  readonly isTooFast: (userId: string) => Effect.Effect<boolean>;
}

interface Named {
  readonly filename: string;
  readonly size: number;
}

/**
 * Makes room for files behind a new link, and answers its id. Their contents
 * come after. `null` when the sender has no room left for them.
 */
export async function reserveTransfer(
  { db, bucket }: DriveFiles,
  userId: string,
  files: readonly Named[],
  {
    most,
    id = randomTransferId(),
    title = null,
    sentWith = null,
  }: {
    /** The bytes that all their live links may hold. */
    readonly most: number;
    readonly id?: string;
    readonly title?: string | null;
    readonly sentWith?: string | null;
  },
): Promise<string | null> {
  // Expired rows would still count against the quota sum below.
  // Delete their blobs too, or the bucket grows forever.
  const expired = await db
    .delete(transfers)
    .where(lt(transfers.expiresAt, new Date()))
    .returning({ id: transfers.id, objectKey: transfers.objectKey });
  for (const row of expired) {
    await bucket.delete(row.objectKey);
  }
  const [used] = await db
    .select({ total: sql<number>`coalesce(sum(${transfers.size}), 0)` })
    .from(transfers)
    .where(liveRows(userId));
  const requested = files.reduce((sum, { size }) => sum + size, 0);
  if ((used?.total ?? 0) + requested > most) return null;
  const now = new Date();
  const rows = files.map(({ filename, size }, position) => ({
    id: fileId(id, position),
    filename,
    size,
    position,
    objectKey: fileId(id, position),
    userId,
    title,
    sentWith,
    createdAt: now,
    expiresAt: expiryDate(now),
  }));
  // D1 takes 100 values in a statement, and a row has twelve.
  const [first, ...rest] = Array.from(
    { length: Math.ceil(rows.length / 8) },
    (_, at) => db.insert(transfers).values(rows.slice(at * 8, at * 8 + 8)),
  );
  if (first) await db.batch([first, ...rest]);
  return id;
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
    most,
  }: {
    readonly id?: string | undefined;
    readonly files: readonly Named[];
    readonly most: number;
  },
): Promise<
  "full" | "taken" | { readonly id: string; readonly arrived: number[] }
> {
  const { bucket, db } = store;
  const before = await db
    .select()
    .from(transfers)
    .where(
      and(ofTransfer(transfers.id, id), gt(transfers.expiresAt, new Date())),
    )
    .orderBy(transfers.position);
  if (before.length === 0) {
    const made = await reserveTransfer(store, userId, files, { id, most });
    return made === null ? "full" : { id, arrived: [] };
  }
  const isSame =
    before.length === files.length &&
    before.every(
      (row, at) =>
        row.userId === userId &&
        row.filename === files[at]?.filename &&
        row.size === files[at].size,
    );
  if (!isSame) return "taken";
  const { objects } = await bucket.list({ prefix: `${id}/` });
  const there = new Set(objects.map(({ key }) => key));
  return {
    id,
    arrived: before.flatMap((row) =>
      there.has(row.objectKey) ? [row.position] : [],
    ),
  };
}
