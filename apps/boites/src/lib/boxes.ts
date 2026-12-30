import type { BoxCaller } from "@shikanime-studio/vfs/boites";
import type { OpenBox, Store } from "./store";
import { Denied } from "@shikanime-studio/vfs";
import { DriveBox } from "@shikanime-studio/vfs/boites";
import { and, eq, isNotNull, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { boxes, users } from "../schema";
import { attempt } from "./attempt";
import { asKept } from "./store";

type Caller = (typeof BoxCaller)["Service"];

/** The box, when this app may open it for this person. */
const find = ({ db }: Store, { app, person }: Caller, id: string) =>
  attempt(async () => {
    const [box] = await db
      .select({ id: boxes.id, storageSince: users.storageSince })
      .from(boxes)
      .innerJoin(users, eq(users.id, boxes.userId))
      .where(
        and(
          eq(boxes.userId, person),
          id === DriveBox
            ? eq(boxes.kind, "drive")
            : and(
                eq(boxes.id, id),
                or(eq(boxes.kind, "drive"), eq(boxes.madeWith, app)),
              ),
        ),
      )
      .limit(1);
    return box;
  });

/** Makes one for who has room, unless it is there. */
const add = (
  { db }: Store,
  { app, person }: Caller,
  { id, kind }: Pick<typeof boxes.$inferSelect, "id" | "kind">,
) =>
  attempt(() =>
    db
      .insert(boxes)
      .select(
        // Every column, in the order of the schema.
        db
          .select({
            id: sql<string>`${id}`.as("id"),
            userId: users.id,
            kind: sql<typeof kind>`${kind}`.as("kind"),
            madeWith: sql<string>`${app}`.as("made_with"),
            lastChange: sql<number>`0`.as("last_change"),
            lastForgottenChange: sql<number>`0`.as("last_forgotten_change"),
            createdAt: sql<Date>`${asKept(Date.now())}`.as("created_at"),
          })
          .from(users)
          .where(and(eq(users.id, person), isNotNull(users.storageSince))),
      )
      .onConflictDoNothing(),
  );

/**
 * Opens a box, and refuses the same way when there is none and when it is of
 * someone else. The one for the drive is made when it is first asked for.
 */
export const openBox = Effect.fnUntraced(function* (
  store: Store,
  caller: Caller,
  id: string,
  make: "make" | "open" = id === DriveBox ? "make" : "open",
) {
  let box = yield* find(store, caller, id);
  if (!box && make === "make") {
    yield* add(
      store,
      caller,
      id === DriveBox
        ? { id: crypto.randomUUID(), kind: "drive" }
        : { id, kind: "app" },
    );
    box = yield* find(store, caller, id);
  }
  if (!box) return yield* new Denied();
  return {
    id: box.id,
    owner: caller.person,
    room: box.storageSince === null ? "none" : "some",
  } satisfies OpenBox;
});

/** Bytes in all boxes of someone, with those that are coming. */
export const usedBy = (owner: string) => sql<number>`(
  (select coalesce(sum(content.size_bytes), 0) from content
    join box on box.id = content.box_id where box.user_id = ${owner})
  + (select coalesce(sum(upload.size_bytes), 0) from upload
    join box on box.id = upload.box_id where box.user_id = ${owner}
      and upload.finished_at is null))`;

/** What the owner of a box can keep in all of theirs. */
export const quotaFor = ({ quotaOf }: Store, { owner, room }: OpenBox) =>
  room === "none" ? Effect.succeed(0) : quotaOf(owner);

/** A box as whoever opened it sees it. */
export const describeBox = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
) {
  const { used } = yield* attempt(() =>
    store.db.get<{ used: number }>(sql`select ${usedBy(box.owner)} as used`),
  );
  return { id: box.id, used, quota: yield* quotaFor(store, box) };
});
