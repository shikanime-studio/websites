import type { Caller } from "@shikanime-studio/app/access/caller";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import type { Schema } from "../schema";
import { and, eq } from "drizzle-orm";
import { oauthConsents } from "../schema";
import { normalizeScopes } from "./scopes";

/** A token still works after it was taken back. What was allowed does not. */
export async function isStillAllowed(
  db: DrizzleD1Database<Schema>,
  { app, subject }: Caller,
  scope: string,
): Promise<boolean> {
  const consents = await db
    .select({ scopes: oauthConsents.scopes })
    .from(oauthConsents)
    .where(
      and(eq(oauthConsents.userId, subject), eq(oauthConsents.clientId, app)),
    );
  return consents.some(({ scopes }) => normalizeScopes(scopes).includes(scope));
}
