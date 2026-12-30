import type { LimitName } from "@shikanime-studio/flags/plans";
import type { UseType } from "@shikanime-studio/sdk/usage";
import type { Hosting } from "../drive/drive-host";
import type { DriveFiles } from "../drive/drive-store";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { accounts, transferFiles, transfers, users } from "../../schema";
import { attempt } from "../drive/attempt";
import { hasLinked, hostedBy } from "../drive/drive-host";
import { makeDriveStore } from "../drive/drive-store";
import { liveOf } from "../transfer-store";

interface Used extends DriveFiles, Hosting {
  /** What the plan of someone allows, by their id in Accounts. */
  readonly mostOf: (subject: string, limit: LimitName) => Effect.Effect<number>;
}

/** What someone uses here, by their id in Accounts. */
export const usesOf = Effect.fnUntraced(function* (
  store: Used,
  subject: string,
) {
  const { db, mostOf } = store;
  const [person] = yield* attempt(() =>
    db
      .select({
        id: users.id,
        email: users.email,
        emailVerified: users.emailVerified,
        sent: sql<number>`(select coalesce(sum(${transferFiles.sizeBytes}), 0)
          from ${transferFiles}
          join ${transfers} on ${eq(transfers.id, transferFiles.transferId)}
          where ${liveOf(sql`${users}.id`)})`,
      })
      .from(users)
      .innerJoin(accounts, eq(accounts.userId, users.id))
      .where(
        and(
          eq(accounts.providerId, "accounts"),
          eq(accounts.accountId, subject),
        ),
      )
      .limit(1),
  );
  const links: UseType = {
    _tag: "Limited",
    limit: "transferBytes",
    // Who never came here has it all left.
    used: person?.sent ?? 0,
    most: yield* mostOf(subject, "transferBytes"),
  };
  if (!person) return [links];
  const space = hostedBy(store, person, yield* hasLinked(db, person.id));
  if (!space) return [links];
  if (space.google) {
    const room = yield* space.google.room.pipe(
      Effect.map(({ used, limit }) => ({ used, most: limit })),
      Effect.catch((error) =>
        Effect.as(Effect.logError("Google Drive has no numbers:", error), null),
      ),
    );
    return [links, { _tag: "Google", room } satisfies UseType];
  }
  const { used, quota } = yield* makeDriveStore(store, space).usage;
  const drive: UseType[] =
    quota === null
      ? []
      : [{ _tag: "Limited", limit: "driveBytes", used, most: quota }];
  return [links, ...drive];
});
