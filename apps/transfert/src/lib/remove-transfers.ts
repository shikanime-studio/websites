import type { SQL } from "drizzle-orm";
import type { Stores } from "./stores";
import { and, eq, inArray, notExists } from "drizzle-orm";
import { Effect } from "effect";
import { boitesKeeps, transferFiles, transfers } from "../schema";
import { inBucket } from "./stores";

/** The links that Boites is asked about at once. Others wait for the next. */
const Together = 10;

const emptyBucket = async (
  { db, bucket }: Stores,
  which: SQL | undefined,
): Promise<void> => {
  const ids = db.select({ id: transfers.id }).from(transfers).where(which);
  const files = await db
    .select({ objectKey: transferFiles.objectKey })
    .from(transferFiles)
    .where(and(inArray(transferFiles.transferId, ids), inBucket));
  const keys = files.map(({ objectKey }) => objectKey);
  for (let at = 0; at < keys.length; at += 1000) {
    await bucket.delete(keys.slice(at, at + 1000));
  }
};

/** Has Boites let go of what it kept for these links, as far as it answers. */
const leaveBoites = async (
  { db, letGo }: Stores,
  which: SQL | undefined,
): Promise<void> => {
  const kept = await db
    .select({
      transferId: boitesKeeps.transferId,
      keepId: boitesKeeps.keepId,
      boxId: boitesKeeps.boxId,
    })
    .from(boitesKeeps)
    .innerJoin(transfers, eq(transfers.id, boitesKeeps.transferId))
    .where(which)
    .limit(Together);
  if (kept.length === 0) return;
  const ids = kept.map(({ transferId }) => transferId);
  // Nobody opens them any more, also when Boites is away just now.
  await db
    .update(transfers)
    .set({ expiresAt: new Date(0) })
    .where(inArray(transfers.id, ids));
  const forget = ({ transferId }: (typeof kept)[number]) =>
    Effect.promise(() =>
      db.delete(boitesKeeps).where(eq(boitesKeeps.transferId, transferId)),
    );
  await Effect.runPromise(
    Effect.forEach(
      kept,
      (keep) =>
        letGo(keep).pipe(
          Effect.andThen(forget(keep)),
          Effect.ignore({ log: true }),
        ),
      { concurrency: 5, discard: true },
    ),
  );
};

/**
 * Deletes links with their files and the contents of these. A link whose files
 * Boites still keeps only ends. It goes with the next that are over.
 */
export async function removeTransfers(
  stores: Stores,
  which: SQL | undefined,
): Promise<void> {
  const { db } = stores;
  // The contents go first: a row that is left finds them again next time.
  await emptyBucket(stores, which);
  await leaveBoites(stores, which);
  const kept = db
    .select()
    .from(boitesKeeps)
    .where(eq(boitesKeeps.transferId, transfers.id));
  await db.delete(transfers).where(and(which, notExists(kept)));
}
