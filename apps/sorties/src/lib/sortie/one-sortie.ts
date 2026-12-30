import type { SortieStatus } from "../../schema";
import type { CastEntry } from "../cast";
import type { SortieRow } from "../database";
import {
  AlreadyAnswered,
  SortieNotFound,
} from "@shikanime-studio/sorties-sdk/contract";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import * as schema from "../../schema";
import { castOf, charactersLine, normalizeCharacters } from "../cast";
import { added, standingOf } from "../database";
import { Shoot, take } from "../inputs";
import { sortieNews, Teller } from "../news/news";
import { subjectsOf } from "../subject/sortie-subjects";
import { ownSortie, query, shownTo, sortieWithId } from "./find";
import {
  insertCast,
  insertCharacters,
  listCast,
  listCharacters,
} from "./on-set";
import { canAccept } from "./sortie";

/** A sortie, for those who are on it. */

const photosOf = (sortieId: string) => {
  const { sortiePhotos: photos } = schema;
  return query((db) =>
    db
      .select({
        id: photos.id,
        contentType: photos.contentType,
        size: photos.sizeBytes,
        createdAt: photos.createdAt,
      })
      .from(photos)
      .where(eq(photos.sortieId, sortieId))
      .orderBy(asc(added(photos))),
  );
};

const attendeesOf = (sortieId: string) => {
  const { sortieAttendees: attendees, users } = schema;
  return query((db) =>
    db
      .select({ name: users.name })
      .from(attendees)
      .innerJoin(users, eq(users.id, attendees.userId))
      .where(eq(attendees.sortieId, sortieId))
      .orderBy(asc(added(attendees))),
  ).pipe(Effect.map((rows) => rows.map(({ name }) => name)));
};

const invitesOf = (sortieId: string) => {
  const { sortieInvites: invites } = schema;
  return query((db) =>
    db
      .select()
      .from(invites)
      .where(eq(invites.sortieId, sortieId))
      .orderBy(desc(added(invites))),
  );
};

/** All of a sortie. To who is not on it, it is as if it was not there. */
export const getSortie = Effect.fnUntraced(function* (
  userId: string,
  id: string,
) {
  const sortie = yield* sortieWithId(id);
  const standing = yield* query((db) => standingOf(db, sortie, userId));
  if (standing === null) return yield* new SortieNotFound();
  const isOwner = standing === "owner";
  return {
    ...shownTo(userId, sortie),
    isOwner,
    isPhotographer: sortie.ledBy === userId,
    photos: yield* photosOf(id),
    subjects: yield* subjectsOf(id),
    attendees: yield* attendeesOf(id),
    characters: yield* query((db) => listCharacters(db, id)),
    cast: yield* query((db) => listCast(db, id)),
    // Invite tokens are capabilities: crew can read the shoot, not hand out
    // more seats. Only the two owners see the links.
    invites: isOwner ? yield* invitesOf(id) : [],
  };
});

const update = Effect.fnUntraced(function* (
  { id }: SortieRow,
  change: Partial<typeof schema.sorties.$inferInsert>,
) {
  const updatedAt = new Date(yield* Clock.currentTimeMillis);
  yield* query(async (db) => {
    await db
      .update(schema.sorties)
      .set({ ...change, updatedAt })
      .where(eq(schema.sorties.id, id));
  });
  return updatedAt;
});

/** Whom a shoot will have, next to those who joined with an account. */
const namedFor = Effect.fnUntraced(function* (
  sortie: SortieRow,
  cast: readonly CastEntry[],
) {
  const [lead] = yield* query((db) =>
    db
      .select({ name: schema.users.name })
      .from(schema.users)
      .where(eq(schema.users.id, sortie.ledBy))
      .limit(1),
  );
  const onSet = yield* query((db) => listCast(db, sortie.id));
  // Who joined with an account stays: only they leave.
  const joined: CastEntry[] = onSet.filter(({ hasAccount }) => hasAccount);
  return castOf([...joined, ...cast], lead?.name ?? "", null).filter(
    (entry) => !joined.includes(entry),
  );
});

/** What a shoot is of, and who is named for it, by one of the two who own it. */
export const setShoot = Effect.fnUntraced(function* (
  userId: string,
  asked: typeof Shoot.Encoded,
) {
  const { sortieId, characters, cast } = yield* take(Shoot, asked);
  const sortie = yield* ownSortie(sortieId, userId);
  if (sortie.kind !== "shoot") return yield* new SortieNotFound();
  const named = yield* namedFor(sortie, cast);
  const characterNames =
    charactersLine(normalizeCharacters(characters)) || null;
  const now = yield* update(sortie, { characterNames });
  const { sortieCast, sortieCharacters } = schema;
  yield* query(async (db) => {
    await db
      .delete(sortieCharacters)
      .where(eq(sortieCharacters.sortieId, sortieId));
    await insertCharacters(db, sortieId, characters);
    await db
      .delete(sortieCast)
      .where(and(eq(sortieCast.sortieId, sortieId), isNull(sortieCast.userId)));
    await insertCast(db, sortieId, named, now);
  });
});

/** The photographer answers a request. All else comes by itself. */
export const changeStatus = Effect.fnUntraced(function* (
  userId: string,
  { id, status }: { id: string; status: SortieStatus },
) {
  const sortie = yield* sortieWithId(id);
  if (sortie.ledBy !== userId) return yield* new SortieNotFound();
  // Sent again, as the first answer got lost.
  if (sortie.status === status) return shownTo(userId, sortie);
  if (status !== "accepted" || !canAccept(sortie.status)) {
    return yield* new AlreadyAnswered();
  }
  const updatedAt = yield* update(sortie, { status });
  if (sortie.requestedBy !== userId) {
    const tell = yield* Teller;
    yield* tell([sortie.requestedBy], sortieNews("sortie_accepted", sortie));
  }
  return shownTo(userId, { ...sortie, status, updatedAt });
});
