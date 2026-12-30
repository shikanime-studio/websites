import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { Profile, take } from "../inputs";
import { query } from "../sortie/find";

const { photographerProfiles: profiles } = schema;

/** Keeps someone's page as they have it now. */
export const saveMyProfile = Effect.fnUntraced(function* (
  userId: string,
  asked: unknown,
) {
  const data = yield* take(Profile, asked);
  const profile = {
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
});
