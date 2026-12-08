import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { createAuth } from "../lib/auth";
import { createD1Database } from "../lib/db";
import {
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  oauthRefreshTokens,
} from "../schema";
import { group, Unauthorized } from "./contract";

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

const sessionUserFor = async (headers: Headers) => {
  const auth = createAuth(createD1Database());
  const session = await auth.api.getSession({ headers });
  return session?.user ?? null;
};

export const isSignedInFor = async (headers: Headers): Promise<boolean> =>
  Boolean(await sessionUserFor(headers));

export const requireSessionFor = async (headers: Headers): Promise<boolean> => {
  if (!(await sessionUserFor(headers))) {
    throw new Unauthorized({});
  }
  return true;
};

export const listAuthorizedClientsFor = async (headers: Headers) => {
  const user = await sessionUserFor(headers);
  if (!user) {
    throw new Unauthorized({});
  }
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
    .where(eq(oauthConsents.userId, user.id));
  return rows.map((row) => ({
    clientId: row.clientId,
    name: row.name,
    scopes: normalizeScopes(row.scopes),
    authorizedAt: row.authorizedAt ? row.authorizedAt.toISOString() : null,
  }));
};

export const revokeClientAccessFor = async (
  clientId: string,
  headers: Headers,
): Promise<void> => {
  const user = await sessionUserFor(headers);
  if (!user) {
    throw new Unauthorized({});
  }
  const db = createD1Database();
  const userId = user.id;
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

const guarded = <A>(run: () => Promise<A>): Effect.Effect<A, Unauthorized> =>
  Effect.tryPromise({
    try: run,
    // Fail closed: any session-read failure is a typed Unauthorized.
    catch: (error) =>
      error instanceof Unauthorized ? error : new Unauthorized({}),
  });

export const handlersLayer = group.toLayer({
  isSignedIn: (_payload, options) =>
    Effect.promise(() =>
      isSignedInFor(new Headers(Object.entries(options.headers))),
    ),
  requireSession: (_payload, options) =>
    guarded(() =>
      requireSessionFor(new Headers(Object.entries(options.headers))),
    ),
  listAuthorizedClients: (_payload, options) =>
    guarded(() =>
      listAuthorizedClientsFor(new Headers(Object.entries(options.headers))),
    ),
  revokeClientAccess: (payload, options) =>
    guarded(() =>
      revokeClientAccessFor(
        payload.clientId,
        new Headers(Object.entries(options.headers)),
      ),
    ),
});
