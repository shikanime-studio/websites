import type { Database } from "@shikanime-studio/platform";
import { and, eq } from "drizzle-orm";
import * as schema from "../../schema";

/** Who a person of Accounts is here, or nobody if they never came. */
export async function userOf(
  db: Database.Db,
  person: string,
): Promise<string | null> {
  const [account] = await db
    .select({ userId: schema.accounts.userId })
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.providerId, "accounts"),
        eq(schema.accounts.accountId, person),
      ),
    )
    .limit(1);
  return account?.userId ?? null;
}
