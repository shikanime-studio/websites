import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../schema";
import { and, eq } from "drizzle-orm";
import { accounts } from "../schema";

/**
 * Who someone is in Accounts, which is how every app names whose files they
 * are. Better Auth gave them another id here. Null for who did not come from
 * Accounts.
 */
export async function findPerson(
  db: DrizzleD1Database<Schema>,
  userId: string,
): Promise<string | null> {
  const [found] = await db
    .select({ id: accounts.accountId })
    .from(accounts)
    .where(
      and(eq(accounts.userId, userId), eq(accounts.providerId, "accounts")),
    )
    .limit(1);
  return found?.id ?? null;
}
