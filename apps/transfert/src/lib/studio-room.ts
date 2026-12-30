import type { DriveFiles } from "./drive/drive-store";
import { lte, sql } from "drizzle-orm";
import {
  driveEntries,
  driveUploads,
  transferFiles,
  transfers,
} from "../schema";
import { removeTransfers } from "./remove-transfers";

/**
 * The room of the whole studio: what everyone keeps in the bucket, in links and
 * drives together. The bucket is free up to a size, and Cloudflare has no limit
 * that stops it there, so this does.
 */

/** Takes old links out. Nothing else does, and the bucket would grow forever. */
export const clearExpired = (files: DriveFiles): Promise<void> =>
  removeTransfers(files, lte(transfers.expiresAt, new Date()));

/** All bytes that are there or on their way. Google has the others. */
const heldBytes = async ({ db }: DriveFiles): Promise<number> => {
  const { held } = await db.get<{ held: number }>(sql`select
    (select coalesce(sum(size_bytes), 0) from ${transferFiles})
    + (select coalesce(sum(size), 0) from ${driveEntries}
      where google_id is null)
    + (select coalesce(sum(size), 0) from ${driveUploads}) as held`);
  return held;
};

/** Whether everyone together may keep `size` bytes more, of at most `most`. */
export async function studioHasRoom(
  files: DriveFiles,
  size: number,
  most: number,
): Promise<boolean> {
  if ((await heldBytes(files)) + size <= most) return true;
  await clearExpired(files);
  return (await heldBytes(files)) + size <= most;
}
