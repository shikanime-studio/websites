import type { BoxCaller } from "@shikanime-studio/boites-sdk/boxes";
import type { Apps } from "@shikanime-studio/boites-sdk/contract";
import type { May } from "@shikanime-studio/boites-sdk/people";
import type { OpenBox, Store } from "./store";
import { DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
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

type Found = Pick<OpenBox, "id" | "owner" | "storage"> & {
  readonly storageSince: Date | null;
};

/** A box that was found, as what opens it needs it. */
const opened = (
  { storageSince, ...box }: Found,
  asker: string | null,
  may: May,
): OpenBox => ({
  ...box,
  asker,
  may,
  room: box.storage === "studio" && storageSince === null ? "none" : "some",
});

/**
 * The box, when this app may open it: for this person, or in its own name, and
 * then only what it made itself.
 */
const find = ({ db }: Store, { app, person }: Caller, id: string) =>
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

/** One that an app made for several people, whoever asks. */
const findShared = ({ db }: Store, app: string, id: string) =>
  attempt(async () => {
    const [box] = await db
      .select(columns)
      .from(boxes)
      .innerJoin(people, eq(people.id, boxes.personId))
      .where(
        and(eq(boxes.id, id), eq(boxes.kind, "app"), eq(boxes.madeWith, app)),
      )
      .limit(1);
    return box;
  });

/**
 * Opens a box for someone that its app lets in. The app says whose it is, so
 * nobody else can make it theirs, and it is made when it is first opened.
 */
const openShared = Effect.fnUntraced(function* (
  store: Store,
  app: string,
  person: string,
  id: string,
) {
  const members = store.peopleOf.get(app);
  if (!members) return yield* new Denied();
  const member = yield* members
    .memberOf(id, person)
    .pipe(
      Effect.mapError(
        () => new Unavailable({ message: `${app} did not say who may.` }),
      ),
    );
  if (!member) return yield* new Denied();
  const { owner, may } = member;
  let box = yield* findShared(store, app, id);
  if (!box) {
    yield* add(store, app, { id, kind: "app", personId: owner });
    box = yield* findShared(store, app, id);
  }
  // Not there when its owner has no room.
  return box?.owner === owner ? opened(box, person, may) : yield* new Denied();
});

/**
 * Opens a box, and refuses the same way when there is none and when it is of
 * someone else. The one for the drive is made when it is first asked for.
 */
export const openBox = Effect.fnUntraced(function* (
  store: Store,
  caller: Caller,
  id: string,
) {
  let box = yield* find(store, caller, id);
  if (!box && id === DriveBox && caller.person !== null) {
    yield* add(store, caller.app, {
      id: crypto.randomUUID(),
      kind: "drive",
      personId: caller.person,
    });
    box = yield* find(store, caller, id);
  }
  // Whoever has it, or the app that made it, may do everything in it.
  if (box) return opened(box, caller.person, "change");
  return caller.person === null || id === DriveBox
    ? yield* new Denied()
    : yield* openShared(store, caller.app, caller.person, id);
});

/**
 * Makes a box for an app, unless it is there. A person can only make one for
 * themselves, and an app that asks in its own name says for whom. Where the app
 * says who is in its boxes, it also says whose this one is.
 */
export const makeBox = Effect.fnUntraced(function* (
  store: Store,
  caller: Caller,
  id: string,
  owner = caller.person,
) {
  if (owner === null || (caller.person ?? owner) !== owner) {
    return yield* new Denied();
  }
  if (caller.person === null || !store.peopleOf.has(caller.app)) {
    yield* add(store, caller.app, { id, kind: "app", personId: owner });
  }
  const box = yield* openBox(store, caller, id);
  // The id is of a box that it made for someone else.
  return box.owner === owner ? box : yield* new Denied();
});

/** What another app kept for the one that asks. */
type Kept = { readonly id: string } | { readonly revision: string };

/**
 * Opens a box for an app that others kept something for in it, which it says.
 * That is all it may use, so whoever calls this looks at nothing else.
 */
export const openKept = Effect.fnUntraced(function* (
  { db }: Store,
  { app, person }: Caller,
  id: string,
  kept: Kept,
) {
  if (person !== null) return yield* new Denied();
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
  return box ? opened(box, null, "change") : yield* new Denied();
});

/**
 * Who is on the page of Boites itself. What is about someone, and not about a
 * box, is no business of the apps.
 */
export const visitorIn = ({ app, person }: Caller) =>
  app === Self && person !== null
    ? Effect.succeed(person)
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

/** What the owner of a box can keep in our storage, in all of theirs. */
export const quotaFor = ({ quotaOf }: Store, { owner, room }: OpenBox) =>
  room === "none" ? Effect.succeed(0) : quotaOf(owner);

/** A box as whoever opened it sees it. */
export const describeBox = Effect.fnUntraced(function* (
  store: Store,
  box: OpenBox,
) {
  const { id, storage } = box;
  // How full someone's storage is, is no business of who shares a box with them.
  if (box.asker !== null && box.asker !== box.owner) {
    return { id, storage, used: 0, quota: null };
  }
  const { room } = yield* needStorage(store, box);
  if (room) return { id, storage, ...(yield* room) };
  const { used } = yield* attempt(() =>
    store.db.get<{ used: number }>(sql`select ${usedBy(box.owner)} as used`),
  );
  return { id, storage, used, quota: yield* quotaFor(store, box) };
});
