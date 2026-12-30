import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import type { Schema as Tables } from "../schema";
import { Buffer } from "node:buffer";
import { and, eq, gt, isNull, or } from "drizzle-orm";
import { oauthAccessTokens, oauthClients } from "../schema";
import { normalizeScopes } from "./scopes";

/** D1, or the database of the tests. */
type Db = BaseSQLiteDatabase<"async", unknown, Tables>;

/** What the provider keeps of a token. */
async function storedToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return Buffer.from(hash).toString("base64url");
}

const bearer = /^Bearer (\S+)$/i;

/**
 * The app that an `Authorization` header stands for, if it speaks in its own
 * name and `scope` is among what it may do so for.
 */
export async function speakingApp(
  db: Db,
  authorization: string | null | undefined,
  scope: string,
  now: Date,
): Promise<string | null> {
  const token = bearer.exec(authorization ?? "")?.[1];
  if (token === undefined) return null;
  const [row] = await db
    .select({
      app: oauthAccessTokens.clientId,
      scopes: oauthAccessTokens.scopes,
    })
    .from(oauthAccessTokens)
    .innerJoin(
      oauthClients,
      eq(oauthClients.clientId, oauthAccessTokens.clientId),
    )
    .where(
      and(
        eq(oauthAccessTokens.token, await storedToken(token)),
        gt(oauthAccessTokens.expiresAt, now),
        isNull(oauthAccessTokens.revoked),
        // A token that someone gave the app speaks for them, not for the app.
        isNull(oauthAccessTokens.userId),
        or(isNull(oauthClients.disabled), eq(oauthClients.disabled, false)),
      ),
    );
  return row && normalizeScopes(row.scopes).includes(scope) ? row.app : null;
}
