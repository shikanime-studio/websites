import type { SessionUser } from "./types";
import { and, eq } from "drizzle-orm";
import * as schema from "../schema";
import { createAuth } from "./auth";
import { createD1Database } from "./db";

/**
 * Resolves the signed-in user from the request cookies, plus whether the
 * Google account carries the calendar grant. The second half matters: a user
 * who signed in before the scopes were requested has an account row without
 * them, and the UI has to offer "connect calendar" instead of pretending the
 * grid is live.
 */
export async function getSessionUser(
  request: Request,
): Promise<SessionUser | null> {
  const db = createD1Database();
  const auth = createAuth(db);
  const session = await auth.api.getSession({
    headers: request.headers,
    asResponse: false,
  });
  if (!session?.user) {
    return null;
  }
  const accounts = await db
    .select({ id: schema.accounts.id, scope: schema.accounts.scope })
    .from(schema.accounts)
    .where(
      and(
        eq(schema.accounts.userId, session.user.id),
        eq(schema.accounts.providerId, "google"),
      ),
    );
  // Google may answer with the broader `.../auth/calendar` when the user
  // already granted it, so the test is "any calendar scope", not an exact
  // string match on the two we ask for.
  const scope = accounts[0]?.scope ?? "";
  const calendarConnected = scope.includes("googleapis.com/auth/calendar");
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    image: session.user.image ?? null,
    calendarConnected,
  };
}
