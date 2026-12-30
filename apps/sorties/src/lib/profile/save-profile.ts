import { and, eq, ne } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { HandleTaken } from "../../rpc/contract";
import * as schema from "../../schema";
import { Profile, take } from "../inputs";
import { query } from "../sortie/find";

/** The pages of the app itself, which a handle would hide behind. */
const RESERVED = new Set([
  "api",
  "guide",
  "new",
  "profile",
  "rpc",
  "sign-in-failed",
  "sorties",
  "whats-new",
]);

const { photographerProfiles: profiles } = schema;

/** The handle, unless the app or someone else has it. */
const freeHandle = Effect.fnUntraced(function* (slug: string, userId: string) {
  const holders = yield* query((db) =>
    db
      .select({ userId: profiles.userId })
      .from(profiles)
      .where(and(eq(profiles.slug, slug), ne(profiles.userId, userId)))
      .limit(1),
  );
  return RESERVED.has(slug) || holders.length > 0
    ? yield* new HandleTaken()
    : slug;
});

/** Keeps someone's page as they have it now. */
export const saveMyProfile = Effect.fnUntraced(function* (
  userId: string,
  asked: unknown,
) {
  const data = yield* take(Profile, asked);
  const slug = yield* freeHandle(data.slug, userId);
  const profile = {
    slug,
    headline: data.headline || null,
    bio: data.bio || null,
    location: data.location || null,
    instagramHandle: data.instagram || null,
    links: data.links,
    requestPolicy: data.acceptRequests
      ? ("open" as const)
      : ("closed" as const),
    updatedAt: new Date(yield* Clock.currentTimeMillis),
  };
  yield* query(async (db) => {
    await db
      .insert(profiles)
      .values({ userId, ...profile })
      .onConflictDoUpdate({ target: profiles.userId, set: profile });
  });
  return { slug };
});
