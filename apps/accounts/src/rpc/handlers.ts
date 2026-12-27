import { CurrentUser } from "@shikanime-studio/app/auth/session";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { createD1Database } from "../lib/db";
import {
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
} from "../schema";
import { group } from "./contract";

/** D1 may hand JSON columns back as strings; never trust the shape. */
export function normalizeScopes(value: unknown): string[] {
  const parsed =
    typeof value === "string"
      ? (() => {
          try {
            return JSON.parse(value) as unknown;
          } catch {
            return [];
          }
        })()
      : value;
  return Array.isArray(parsed)
    ? parsed.filter((scope): scope is string => typeof scope === "string")
    : [];
}

export const listAuthorizedClientsFor = async (userId: string) => {
  const db = createD1Database();
  const rows = await db
    .select({
      clientId: oauthConsents.clientId,
      name: oauthClients.name,
      scopes: oauthConsents.scopes,
      authorizedAt: oauthConsents.createdAt,
    })
    .from(oauthConsents)
    .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
    .where(eq(oauthConsents.userId, userId));
  return rows.map((row) => ({
    clientId: row.clientId,
    name: row.name,
    scopes: normalizeScopes(row.scopes),
    authorizedAt: row.authorizedAt ? row.authorizedAt.toISOString() : null,
  }));
};

export const revokeClientAccessFor = async (
  clientId: string,
  userId: string,
): Promise<void> => {
  const db = createD1Database();
  await db
    .delete(oauthAccessTokens)
    .where(
      and(
        eq(oauthAccessTokens.userId, userId),
        eq(oauthAccessTokens.clientId, clientId),
      ),
    );
  await db
    .delete(oauthRefreshTokens)
    .where(
      and(
        eq(oauthRefreshTokens.userId, userId),
        eq(oauthRefreshTokens.clientId, clientId),
      ),
    );
  await db
    .delete(oauthConsents)
    .where(
      and(
        eq(oauthConsents.userId, userId),
        eq(oauthConsents.clientId, clientId),
      ),
    );
};

export const handlersLayer = group.toLayer({
  listAuthorizedClients: () =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => listAuthorizedClientsFor(id)),
    ),
  revokeClientAccess: ({ clientId }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => revokeClientAccessFor(clientId, id)),
    ),
});
