import type { SortieRow } from "../database";
import type { Making, Release } from "../types";
import {
  NotAllowed,
  NotConnected,
} from "@shikanime-studio/sorties-sdk/contract";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { and, eq } from "drizzle-orm";
import { Clock, Effect, Option, Schema } from "effect";
import * as schema from "../../schema";
import { TRANSFERT_SITE } from "../config";
import { Database, standingOf } from "../database";
import { sortieBy } from "../sortie/find";
import { Fade } from "./fade";
import { maySend, permissionOf } from "./rights";

/**
 * The project in Fade where the photos of a sortie last. It belongs to who made
 * it from the files they sent, and nobody else on the sortie is put in it. The
 * others get what is sent from it, as links of Transfert.
 */

const projectOf = Effect.fnUntraced(function* (sortieId: string) {
  const db = yield* Database;
  const [project] = yield* Effect.promise(() =>
    db
      .select()
      .from(schema.sortieProjects)
      .where(eq(schema.sortieProjects.sortieId, sortieId)),
  );
  return project ?? null;
});

/** Whom Sorties put in it, by their id in Accounts, when it still did. */
const membersIn = Schema.decodeUnknownOption(
  Schema.Array(Schema.Tuple([Schema.String, Schema.Unknown])),
);

const isIn = Effect.fnUntraced(function* (
  project: (typeof schema.sortieProjects)["$inferSelect"],
  userId: string,
) {
  if (project.createdBy === userId) return true;
  const members = Option.getOrElse(membersIn(project.members), () => []);
  if (members.length === 0) return false;
  const db = yield* Database;
  const known = yield* Effect.promise(() =>
    db
      .select({ person: schema.accounts.accountId })
      .from(schema.accounts)
      .where(
        and(
          eq(schema.accounts.providerId, "accounts"),
          eq(schema.accounts.userId, userId),
        ),
      ),
  );
  return known.some(({ person }) => members.some(([id]) => id === person));
});

/** The project, for who is in it, and whether they can make one if not. */
export const projectFor = Effect.fnUntraced(function* (
  sortie: SortieRow,
  userId: string,
) {
  const project = yield* projectOf(sortie.id);
  if (project) {
    const making: Making = "none";
    const isTheirs = yield* isIn(project, userId);
    return { project: isTheirs ? project.projectId : null, making };
  }
  const making: Making = !maySend(sortie, userId)
    ? "none"
    : (yield* permissionOf("fade-project-making", userId))
      ? "ready"
      : "unconnected";
  return { project: null, making };
});

/** Makes the project from files that someone sent, or finds theirs. */
export const makeProject = Effect.fnUntraced(function* (
  userId: string,
  id: string,
) {
  const db = yield* Database;
  const fade = yield* Fade;
  const [sent] = yield* Effect.promise(() =>
    db
      .select({ sortie: schema.sorties })
      .from(schema.sortieDeliveries)
      .innerJoin(
        schema.sorties,
        eq(schema.sorties.id, schema.sortieDeliveries.sortieId),
      )
      .where(
        and(
          eq(schema.sortieDeliveries.id, id),
          eq(schema.sortieDeliveries.sentBy, userId),
        ),
      ),
  );
  if (!sent) return yield* new NotAllowed();
  const { sortie } = sent;
  // They may have left since they sent them.
  const standing = yield* Effect.promise(() => standingOf(db, sortie, userId));
  if (!standing || !maySend(sortie, userId)) return yield* new NotAllowed();
  const permission =
    (yield* permissionOf("fade-project-making", userId)) ??
    (yield* new NotConnected());
  const now = new Date(yield* Clock.currentTimeMillis);
  // It is noted first: of two who ask at once, one makes it.
  const noted = yield* Effect.promise(() =>
    db
      .insert(schema.sortieProjects)
      .values({
        sortieId: sortie.id,
        projectId: crypto.randomUUID(),
        createdBy: userId,
        createdAt: now,
      })
      .onConflictDoNothing()
      .returning({ project: schema.sortieProjects.projectId }),
  );
  const project = yield* projectOf(sortie.id);
  if (project?.createdBy !== userId) return yield* new NotAllowed();
  // Fade has it already, maybe with another name by now.
  if (noted.length === 0) return { project: project.projectId };
  yield* fade
    .make(permission, { id: project.projectId, name: sortie.title })
    .pipe(
      Effect.tapError(() =>
        Effect.promise(() =>
          db
            .delete(schema.sortieProjects)
            .where(eq(schema.sortieProjects.projectId, project.projectId)),
        ),
      ),
    );
  return { project: project.projectId };
});

/** What was sent from the project, for everyone on the sortie. */
export const listReleases = Effect.fnUntraced(function* (
  userId: string,
  token: string,
) {
  const db = yield* Database;
  const fade = yield* Fade;
  const sortie = yield* sortieBy(token);
  const standing = yield* Effect.promise(() => standingOf(db, sortie, userId));
  if (!standing) return yield* new NotAllowed();
  const project = yield* projectOf(sortie.id);
  if (!project) return [];
  // Asked in the name of its owner, as the others are not in it.
  const permission = yield* permissionOf(
    "fade-project-making",
    project.createdBy,
  );
  if (!permission) return [];
  const releases = yield* fade.releases(permission, project.projectId).pipe(
    // They took it back in Accounts, which is theirs to do.
    Effect.catchTag("NotConnected", () => Effect.succeed([])),
  );
  return releases.map(
    ({ id, number, name, photos, expiresAt, sender }): Release => ({
      ...{ id, number, name, photos, sender: sender.name },
      expiresAt: new Date(expiresAt),
      url: transferUrl(TRANSFERT_SITE, id),
    }),
  );
});
