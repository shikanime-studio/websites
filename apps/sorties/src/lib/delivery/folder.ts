import type { Folder } from "../../rpc/contract";
import type { SortieRow } from "../database";
import type { Seats } from "./seats";
import { and, eq, inArray } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { NotAllowed, NotConnected } from "../../rpc/contract";
import * as schema from "../../schema";
import { Database, membersOf, standingOf } from "../database";
import { Projects } from "./projects";
import { maySend, permissionOf, sortieBy } from "./rights";
import { changesBetween, readSeats, writeSeats } from "./seats";
import { tellOthers } from "./tell";

/**
 * The folder of a sortie: a project in Accounts, whose files Transfert keeps in
 * the drive of who made it. The pages read and add files there themselves. Here
 * is only which project it is, and that the people on the sortie are in it.
 */

const permissionToMake = (userId: string) =>
  permissionOf("project-making", userId);

const asMember = Effect.fnUntraced(function* (userId: string, token: string) {
  const db = yield* Database;
  const sortie = yield* sortieBy(token);
  const standing = yield* Effect.promise(() => standingOf(db, sortie, userId));
  return standing ? sortie : yield* new NotAllowed();
});

const asSender = Effect.fnUntraced(function* (userId: string, token: string) {
  const sortie = yield* asMember(userId, token);
  return maySend(sortie, userId) ? sortie : yield* new NotAllowed();
});

const folderOf = Effect.fnUntraced(function* ({ id }: SortieRow) {
  const db = yield* Database;
  const [folder] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sortieFolders)
      .where(eq(schema.sortieFolders.sortieId, id)),
  );
  return folder ?? null;
});

const forget = Effect.fnUntraced(function* (project: string) {
  const db = yield* Database;
  yield* Effect.promise(() =>
    db
      .delete(schema.sortieFolders)
      .where(eq(schema.sortieFolders.projectId, project)),
  );
});

/** Who is to be in the project, by their id in Accounts. Its owner is anyway. */
const seatsFor = Effect.fnUntraced(function* (
  sortie: SortieRow,
  owner: string,
) {
  const db = yield* Database;
  return yield* Effect.promise(async (): Promise<Seats> => {
    const members = await membersOf(db, sortie);
    const others = members.map(({ id }) => id).filter((id) => id !== owner);
    const seats = new Map<string, "editor" | "viewer">();
    // D1 takes 100 values in a statement.
    for (let at = 0; at < others.length; at += 90) {
      const known = await db
        .select({
          person: schema.accounts.accountId,
          userId: schema.accounts.userId,
        })
        .from(schema.accounts)
        .where(
          and(
            eq(schema.accounts.providerId, "accounts"),
            inArray(schema.accounts.userId, others.slice(at, at + 90)),
          ),
        );
      for (const { person, userId } of known) {
        seats.set(person, maySend(sortie, userId) ? "editor" : "viewer");
      }
    }
    return seats;
  });
});

/**
 * Puts who joined in the project, and takes out who left. What did not work is
 * tried again the next time someone looks, so it never fails.
 */
const seatPeople = Effect.fnUntraced(function* (sortie: SortieRow) {
  const db = yield* Database;
  const projects = yield* Projects;
  const folder = yield* folderOf(sortie);
  if (!folder) return;
  const seats = new Map(readSeats(folder.seats));
  const wanted = yield* seatsFor(sortie, folder.madeBy);
  const changes = changesBetween(seats, wanted);
  if (changes.length === 0) return;
  const permission = yield* permissionToMake(folder.madeBy);
  if (!permission) return;
  yield* Effect.forEach(
    changes,
    (change) =>
      projects.seat(permission, folder.projectId, change).pipe(
        Effect.catchTag("PersonNotFound", (notFound) =>
          // Gone from the project already, which is what is wanted.
          change.role === null ? Effect.void : Effect.fail(notFound),
        ),
        Effect.andThen(
          Effect.sync(() => {
            if (change.role === null) seats.delete(change.person);
            else seats.set(change.person, change.role);
          }),
        ),
        // One that can't be in it does not keep the others out.
        Effect.catchTags({
          PersonNotFound: () => Effect.void,
          TooMany: () => Effect.void,
        }),
      ),
    { discard: true },
  ).pipe(
    // The owner deleted it in Accounts.
    Effect.catchTag("ProjectNotFound", () => forget(folder.projectId)),
    Effect.catchTags({
      NotConnected: () => Effect.void,
      AccountsAway: (error) => Effect.logWarning(error),
    }),
  );
  yield* Effect.promise(() =>
    db
      .update(schema.sortieFolders)
      .set({ seats: writeSeats(seats) })
      .where(eq(schema.sortieFolders.projectId, folder.projectId)),
  );
});

/** After someone joined or left the sortie behind this link. */
export const followPeople = (token: string) =>
  sortieBy(token).pipe(
    Effect.flatMap(seatPeople),
    Effect.catchTag("SortieNotFound", () => Effect.void),
  );

/** The folder of a sortie, for someone who is on it. */
export const getFolder = Effect.fnUntraced(function* (
  userId: string,
  token: string,
) {
  const sortie = yield* asMember(userId, token);
  yield* seatPeople(sortie);
  const folder = yield* folderOf(sortie);
  return {
    project: folder?.projectId ?? null,
    isMine: folder?.madeBy === userId,
    canMake: maySend(sortie, userId),
    isConnected: (yield* permissionToMake(userId)) !== null,
  } satisfies (typeof Folder)["Type"];
});

/** Makes a project for a sortie that has none, in the name of who asks. */
export const makeFolder = Effect.fnUntraced(function* (
  userId: string,
  token: string,
) {
  const db = yield* Database;
  const projects = yield* Projects;
  const sortie = yield* asSender(userId, token);
  if (yield* folderOf(sortie)) return;
  const permission =
    (yield* permissionToMake(userId)) ?? (yield* new NotConnected());
  const id = crypto.randomUUID();
  yield* (
    projects
      .make(permission, { id, name: sortie.title.slice(0, 200) })
      // The same one again, if only the answer was lost.
      .pipe(
        Effect.retry({
          times: 1,
          while: ({ _tag }) => _tag === "AccountsAway",
        }),
      )
  );
  const now = new Date(yield* Clock.currentTimeMillis);
  const kept = yield* Effect.promise(() =>
    db
      .insert(schema.sortieFolders)
      .values({
        sortieId: sortie.id,
        projectId: id,
        madeBy: userId,
        createdAt: now,
      })
      .onConflictDoNothing()
      .returning({ project: schema.sortieFolders.projectId }),
  );
  // Someone else was faster, and theirs is the one.
  if (kept.length === 0) yield* Effect.ignore(projects.remove(permission, id));
  else yield* seatPeople(sortie);
});

/** Deletes the project, and goes back to transfers. */
export const dropFolder = Effect.fnUntraced(function* (
  userId: string,
  token: string,
) {
  const projects = yield* Projects;
  const folder = yield* folderOf(yield* asMember(userId, token));
  if (!folder) return;
  if (folder.madeBy !== userId) return yield* new NotAllowed();
  const permission =
    (yield* permissionToMake(userId)) ?? (yield* new NotConnected());
  yield* projects
    .remove(permission, folder.projectId)
    .pipe(Effect.catchTag("ProjectNotFound", () => Effect.void));
  yield* forget(folder.projectId);
});

/** After someone added files to the folder. */
export const tellOfFiles = Effect.fnUntraced(function* (
  userId: string,
  token: string,
) {
  const sortie = yield* asSender(userId, token);
  if (!(yield* folderOf(sortie))) return yield* new NotAllowed();
  yield* tellOthers(sortie.id, userId);
});
