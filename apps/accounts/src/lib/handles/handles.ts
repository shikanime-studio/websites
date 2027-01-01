import type { Database } from "@shikanime-studio/platform";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { users } from "../../schema";

/** Whose handle it is, by their id. */
export const holderOf = (
  db: Database.Db,
  handle: string,
): Effect.Effect<string | null> =>
  Effect.promise(async () => {
    const [holder] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, handle));
    return holder?.id ?? null;
  });

/** The handle that someone chose, if they did. */
export const handleOf = (
  db: Database.Db,
  person: string,
): Effect.Effect<string | null> =>
  Effect.promise(async () => {
    const [found] = await db
      .select({ handle: users.username })
      .from(users)
      .where(eq(users.id, person));
    return found?.handle ?? null;
  });
