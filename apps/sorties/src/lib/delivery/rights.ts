import type { Access } from "@shikanime-studio/sdk/scopes";
import { Database } from "@shikanime-studio/platform";
import { accessProviderOf } from "@shikanime-studio/sdk/scopes";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";

/** What someone allowed Sorties to do for them in another app, if they did. */
export const permissionOf = Effect.fnUntraced(function* (
  access: Access,
  userId: string,
) {
  const db = yield* Database.Database;
  const [permission] = yield* Effect.promise(() =>
    db
      .select({ id: schema.accounts.id, userId: schema.accounts.userId })
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.providerId, accessProviderOf(access)),
          eq(schema.accounts.userId, userId),
        ),
      )
      .limit(1),
  );
  return permission ?? null;
});
