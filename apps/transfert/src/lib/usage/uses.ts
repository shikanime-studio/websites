import type { LimitName } from "@shikanime-studio/flags/plans";
import type { UseType } from "@shikanime-studio/sdk/usage";
import type { Stores } from "../stores";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { accounts, transferFiles, transfers, users } from "../../schema";
import { attempt } from "../attempt";
import { inBucket } from "../stores";
import { liveOf } from "../transfer-store";

interface Used {
  readonly db: Stores["db"];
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
        sent: sql<number>`(select coalesce(sum(${transferFiles.sizeBytes}), 0)
          from ${transferFiles}
          join ${transfers} on ${eq(transfers.id, transferFiles.transferId)}
          where ${and(liveOf(sql`${users}.id`), inBucket)})`,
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
  return [links];
});
