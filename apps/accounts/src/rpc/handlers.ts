import type { SiteName } from "@shikanime-studio/app/site";
import { CurrentUser } from "@shikanime-studio/app/auth/session";
import { and, eq, isNull } from "drizzle-orm";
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

/** What the studio's apps ask for, which the prompt says before the tap. */
const appScopes = ["openid", "profile", "email"];

/**
 * Remembers that someone let an app use their account, as the consent page
 * does. It is then listed with the others, and can be taken back.
 */
export const allowAppFor = async (
  app: SiteName,
  userId: string,
): Promise<void> => {
  // Accounts is no client of itself.
  if (app === "accounts") return;
  const db = createD1Database();
  const [known] = await db
    .select({ id: oauthConsents.id, scopes: oauthConsents.scopes })
    .from(oauthConsents)
    .where(
      and(
        eq(oauthConsents.userId, userId),
        eq(oauthConsents.clientId, app),
        isNull(oauthConsents.referenceId),
      ),
    );
  const now = new Date();
  if (known) {
    const scopes = [
      ...new Set([...normalizeScopes(known.scopes), ...appScopes]),
    ];
    await db
      .update(oauthConsents)
      .set({ scopes, updatedAt: now })
      .where(eq(oauthConsents.id, known.id));
    return;
  }
  await db.insert(oauthConsents).values({
    id: crypto.randomUUID(),
    clientId: app,
    userId,
    scopes: appScopes,
    createdAt: now,
    updatedAt: now,
  });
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
  allowApp: ({ app }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => allowAppFor(app, id)),
    ),
  revokeClientAccess: ({ clientId }) =>
    Effect.flatMap(CurrentUser, ({ id }) =>
      Effect.promise(() => revokeClientAccessFor(clientId, id)),
    ),
});
