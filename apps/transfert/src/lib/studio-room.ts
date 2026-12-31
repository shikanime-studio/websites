import type { Stores } from "./stores";
import { lte, sql } from "drizzle-orm";
import { transferFiles, transfers } from "../schema";
import { removeTransfers } from "./remove-transfers";
import { inBucket } from "./stores";

/**
 * The room of the whole studio: what everyone keeps in the bucket together.
 * The bucket is free up to a size, and Cloudflare has no limit
 * that stops it there, so this does.
 */

/** Takes old links out. Nothing else does, and the bucket would grow forever. */
export const clearExpired = (files: Stores): Promise<void> =>
  removeTransfers(files, lte(transfers.expiresAt, new Date()));

/** All bytes that are there or on their way. */
const heldBytes = async ({ db }: Stores): Promise<number> => {
  const [all] = await db
    .select({
      held: sql<number>`coalesce(sum(${transferFiles.sizeBytes}), 0)`,
    })
    .from(transferFiles)
    .where(inBucket);
  return all?.held ?? 0;
};

/** Whether everyone together may keep `size` bytes more, of at most `most`. */
export async function studioHasRoom(
  files: Stores,
  size: number,
  most: number,
): Promise<boolean> {
  if ((await heldBytes(files)) + size <= most) return true;
  await clearExpired(files);
  return (await heldBytes(files)) + size <= most;
}
