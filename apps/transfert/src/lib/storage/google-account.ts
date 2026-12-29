import type { DriveFiles } from "../drive/drive-store";
import { and, eq } from "drizzle-orm";
import { accounts } from "../../schema";
import { attempt } from "../drive/attempt";
import { GoogleProvider } from "../drive/drive-host";

/**
 * Forgets the permission for someone's Google Drive. It is not taken back at
 * Google, which would end what the other apps of the studio were allowed too.
 */
export const forgetGoogleOf = (
  { db }: Pick<DriveFiles, "db">,
  userId: string,
) =>
  attempt(() =>
    db
      .delete(accounts)
      .where(
        and(
          eq(accounts.userId, userId),
          eq(accounts.providerId, GoogleProvider),
        ),
      ),
  );
