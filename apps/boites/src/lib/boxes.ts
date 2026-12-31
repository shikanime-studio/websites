import type {
  AppCaller,
  Box,
  BoxCaller,
  PassHolder,
} from "@shikanime-studio/boites-sdk/boxes";
import type { Apps } from "@shikanime-studio/boites-sdk/contract";
import type { Unavailable } from "@shikanime-studio/vfs";
import type { OpenBox, Store } from "./store";
import { DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import { Denied } from "@shikanime-studio/vfs";
import { and, eq, isNotNull, ne, or, sql } from "drizzle-orm";
import { Effect } from "effect";
import { boxes, contents, people, retentions } from "../schema";
import { attempt } from "./attempt";
import { needStorage } from "./storages";
import { asKept } from "./store";

type Caller = (typeof BoxCaller)["Service"];

/**
 * Which app asks, and for whom if anyone, from the headers of a request. Null
 * for what Accounts did not sign.
 */
export type FindCaller = (
  headers: Headers,
) => Effect.Effect<Caller | null, Unavailable>;

/** What Boites is called where it says which app made something. */
export const Self = "boites";

const columns = {
  id: boxes.id,
  owner: boxes.personId,
  storageSince: people.storageSince,
  storage: people.chosenStorage,
};

/** A box that was found, as what opens it needs it. */
const opened = ({
  storageSince,
  ...box
}: Omit<OpenBox, "room"> & { storageSince: Date | null }): OpenBox => ({
  ...box,
  room: box.storage === "studio" && storageSince === null ? "none" : "some",
});

/**
 * The box, when this app may open it: for this person, or in its own name, and
 * then only what it made itself.
 */
const find = ({ db }: Store, { app, person }: AppCaller, id: string) =>
  attempt(async () => {
    const isMadeWith = eq(boxes.madeWith, app);
    const [box] = await db
      .select(columns)
      .from(boxes)
      .innerJoin(people, eq(people.id, boxes.personId))
      .where(
        person === null
          ? and(eq(boxes.id, id), eq(boxes.kind, "app"), isMadeWith)
          : and(
              eq(boxes.personId, person),
              id === DriveBox
                ? eq(boxes.kind, "drive")
                : and(
                    eq(boxes.id, id),
                    or(eq(boxes.kind, "drive"), isMadeWith),
                  ),
            ),
      )
      .limit(1);
    return box;
  });

/** Makes one for who has room, unless it is there. */
const add = (
  { db }: Store,
  app: string,
  {
    id,
    kind,
    personId,
  }: Pick<typeof boxes.$inferSelect, "id" | "kind" | "personId">,
) =>
  attempt(() =>
    db
      .insert(boxes)
      .select(
        // Every column, in the order of the schema.
        db
          .select({
            id: sql<string>`${id}`.as("id"),
            personId: people.id,
            kind: sql<typeof kind>`${kind}`.as("kind"),
            madeWith: sql<string>`${app}`.as("made_with"),
            lastChange: sql<number>`0`.as("last_change"),
            lastForgottenChange: sql<number>`0`.as("last_forgotten_change"),
            createdAt: sql<Date>`${asKept(Date.now())}`.as("created_at"),
          })
          .from(people)
          .where(
            and(
              eq(people.id, personId),
              or(
                isNotNull(people.storageSince),
                ne(people.chosenStorage, "studio"),
              ),
            ),
          ),
      )
      .onConflictDoNothing(),
  );

/** What is done in a box. All that is not for a pass is `own`. */
export type Doing = "look" | "change" | "own";

/** The box of a pass, for what the pass allows, as long as it is there. */
const openPassed = Effect.fnUntraced(function* (
  store: Store,
  { app, box: id, may }: PassHolder,
  asked: string,
  doing: Doing,
) {
  const isAllowed = doing === "look" || doing === may;
  if (asked !== id || !isAllowed) return yield* new Denied();
  const box = yield* find(store, { app, person: null }, id);
  return box ? opened(box) : yield* new Denied();
});

/**
 * Opens a box, and refuses the same way when there is none and when it is of
 * someone else. The one for the drive is made when it is first asked for.
 */
export const openBox = Effect.fnUntraced(function* (
  store: Store,
  caller: Caller,
  id: string,
  doing: Doing = "own",
) {
  if ("may" in caller) return yield* openPassed(store, caller, id, doing);
  let box = yield* find(store, caller, id);
  if (!box && id === DriveBox && caller.person !== null) {
    yield* add(store, caller.app, {
      id: crypto.randomUUID(),
      kind: "drive",
      personId: caller.person,
    });
    box = yield* find(store, caller, id);
  }
  return box ? opened(box) : yield* new Denied();
});

/**
 * Makes a box for an app, unless it is there. A person can only make one for
 * themselves, and an app that asks in its own name says for whom.
 */
export const makeBox = Effect.fnUntraced(function* (
  store: Store,
  caller: Caller,
  id: string,
  asked?: string,
) {
  if ("may" in caller) return yield* new Denied();
  const owner = asked ?? caller.person;
  if (owner === null || (caller.person ?? owner) !== owner) {
    return yield* new Denied();
  }
  yield* add(store, caller.app, { id, kind: "app", personId: owner });
  const box = yield* openBox(store, caller, id);
  // The id is of a box that it made for someone else.
  return box.owner === owner ? box : yield* new Denied();
});

/**
 * The box that a pass may be made for: one that this app made for the person it
 * asks for. A drive holds more than the app knows of, so it is never shared.
 */
export const openToPass = Effect.fnUntraced(function* (
  store: Store,
  caller: Caller,
  id: string,
) {
  if ("may" in caller) return yield* new Denied();
  const { app, person } = caller;
  const box = yield* find(store, { app, person: null }, id);
  if (box?.owner !== person) return yield* new Denied();
  return { app, box: box.id };
});

/** What another app kept for the one that asks. */
type Kept = { readonly id: string } | { readonly revision: string };

/**
 * Opens a box for an app that others kept something for in it, which it says.
 * That is all it may use, so whoever calls this looks at nothing else.
 */
export const openKept = Effect.fnUntraced(function* (
  { db }: Store,
  caller: Caller,
  id: string,
  kept: Kept,
) {
  const { app } = caller;
  if ("may" in caller || caller.person !== null) return yield* new Denied();
  const [box] = yield* attempt(() =>
    db
      .select(columns)
      .from(retentions)
      .innerJoin(boxes, eq(boxes.id, retentions.boxId))
      .innerJoin(people, eq(people.id, boxes.personId))
      .where(
        and(
          eq(boxes.id, id),
          eq(retentions.readWith, app),
          "id" in kept
            ? eq(retentions.id, kept.id)
            : sql`exists (select 1 from retention_content
                where retention_id = ${retentions.id}
                and content_id = ${kept.revision})`,
        ),
      )
      .limit(1),
  );
  return box ? opened(box) : yield* new Denied();
});

/**
 * Who is on the page of Boites itself. What is about someone, and not about a
 * box, is no business of the apps.
 */
export const visitorIn = (caller: Caller) =>
  "person" in caller && caller.app === Self && caller.person !== null
    ? Effect.succeed(caller.person)
    : Effect.fail(new Denied());

/** The apps that made boxes for someone, and the bytes in them. */
export const listApps = (
  { db }: Store,
  person: string,
): Effect.Effect<Apps, Unavailable> =>
  attempt(() =>
    db
      .select({
        app: boxes.madeWith,
        used: sql<number>`coalesce(sum(${contents.sizeBytes}), 0)`,
      })
      .from(boxes)
      .leftJoin(contents, eq(contents.boxId, boxes.id))
      .where(and(eq(boxes.personId, person), eq(boxes.kind, "app")))
      .groupBy(boxes.madeWith)
      .orderBy(boxes.madeWith),
  );

/** Bytes that someone has in our storage, with those that are coming. */
export const usedBy = (owner: string) =>
  sql<number>`(select used_bytes from person where id = ${owner})`;

/** The same for everyone together. */
export const usedByAll = sql<number>`(
  select coalesce(sum(used_bytes), 0) from person)`;

/** What the owner of a box can keep in our storage for free, in all of theirs. */
export const quotaFor = ({ quotaOf }: Store, { owner, room }: OpenBox) =>
  room === "none" ? Effect.succeed(0) : quotaOf(owner);

/**
 * The same with their credit, up to what everyone can keep. It asks Accounts,
 * so only when what is free is not enough.
 */
export const quotaWithCredit = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
) {
  const free = yield* quotaFor(store, box);
  if (box.room === "none") return free;
  const paid = yield* store.creditRoomOf(box.owner);
  return Math.max(free, Math.min(free + paid, yield* store.mostOfAll));
});

/** For who has a pass: what the owner keeps elsewhere is not their business. */
export const describePassed = ({ id, storage }: OpenBox): Box => ({
  ...{ id, storage },
  ...{ used: 0, quota: null },
});

/** A box as its owner sees it. */
export const describeBox = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
) {
  const { id, storage } = box;
  const { room } = yield* needStorage(store, box);
  if (room) return { id, storage, ...(yield* room) };
  const { used } = yield* attempt(() =>
    store.db.get<{ used: number }>(sql`select ${usedBy(box.owner)} as used`),
  );
  const free = yield* quotaFor(store, box);
  const quota = used > free ? yield* quotaWithCredit(store, box) : free;
  return { id, storage, used, quota };
});
