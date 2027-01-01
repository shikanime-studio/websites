import type { Database } from "@shikanime-studio/platform";
import { HandleTaken } from "@shikanime-studio/accounts-sdk/own-handle";
import { and, eq, ne, notExists } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { Clock, Effect } from "effect";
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

/** Gives someone a handle in place of theirs, unless someone else has it. */
export const chooseHandle = Effect.fn("chooseHandle")(function* (
  db: Database.Db,
  person: string,
  handle: string,
) {
  const others = alias(users, "others");
  const isFree = notExists(
    db
      .select({ id: others.id })
      .from(others)
      .where(and(eq(others.username, handle), ne(others.id, person))),
  );
  const updatedAt = new Date(yield* Clock.currentTimeMillis);
  // One question, so that nobody comes between looking and taking.
  const given = yield* Effect.promise(() =>
    db
      .update(users)
      .set({ username: handle, updatedAt })
      .where(and(eq(users.id, person), isFree))
      .returning({ id: users.id }),
  );
  if (given.length === 0) return yield* new HandleTaken();
});
