import type { SQL } from "drizzle-orm";
import type { DriveFiles } from "./drive/drive-store";
import { inArray } from "drizzle-orm";
import { transferFiles, transfers } from "../schema";

/** Deletes links with their files and the contents of these. */
export async function removeTransfers(
  { db, bucket }: DriveFiles,
  which: SQL | undefined,
): Promise<void> {
  const ids = db.select({ id: transfers.id }).from(transfers).where(which);
  const files = await db
    .select({ objectKey: transferFiles.objectKey })
    .from(transferFiles)
    .where(inArray(transferFiles.transferId, ids));
  // The contents go first: a row that is left finds them again next time.
  const keys = files.map(({ objectKey }) => objectKey);
  for (let at = 0; at < keys.length; at += 1000) {
    await bucket.delete(keys.slice(at, at + 1000));
  }
  await db.delete(transfers).where(which);
}
