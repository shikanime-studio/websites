import type { Full, NotFound } from "@shikanime-studio/vfs";
import type { GoogleContents } from "@shikanime-studio/vfs/google";
import type { DriveFiles, DriveSpace } from "./drive-store";
import { Unavailable } from "@shikanime-studio/vfs";
import { GoogleRoot } from "@shikanime-studio/vfs/google";
import { Root } from "@shikanime-studio/vfs/server";
import { and, eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { driveEntries, driveHomes } from "../../schema";
import { attempt } from "./attempt";

/** The folder at the top of someone's Google Drive that all of it is in. */
export const HomeName = "Transfert";

/**
 * The folders in someone's Google Drive that look like those of their drive
 * here, so that they find their files there. One is made when the first file
 * goes into it, and again when they put it in the bin.
 */
export function googleFolders(
  { db }: Pick<DriveFiles, "db">,
  { id: userId, project }: DriveSpace,
  google: GoogleContents,
) {
  type Made = Effect.Effect<string, Full | NotFound | Unavailable>;

  /**
   * `known` if it is still there, or else a new one. `keep` answers false for
   * who comes second, and then `again` finds the folder of who was first.
   */
  const ensure = Effect.fnUntraced(function* ({
    known,
    name,
    parent,
    keep,
    again,
  }: {
    readonly known: string | null;
    readonly name: string;
    readonly parent: Made;
    readonly keep: (made: string) => Promise<boolean>;
    readonly again: Made;
  }) {
    if (known !== null && (yield* google.isThere(known))) return known;
    const made = yield* google.makeFolder(yield* parent, name);
    if (yield* attempt(() => keep(made))) return made;
    yield* Effect.ignore(google.discard(made), { log: true });
    return yield* again;
  });

  const homeOf = (of: DriveSpace["project"]): Made =>
    Effect.gen(function* () {
      const here = and(
        eq(driveHomes.userId, userId),
        sql`${driveHomes.project} is ${of?.id ?? null}`,
      );
      const [row] = yield* attempt(() =>
        db.select().from(driveHomes).where(here).limit(1),
      );
      return yield* ensure({
        known: row?.googleId ?? null,
        name: of?.name ?? HomeName,
        parent: of ? homeOf(undefined) : Effect.succeed(GoogleRoot),
        keep: async (googleId) => {
          const { meta } = row
            ? await db
                .update(driveHomes)
                .set({ googleId })
                .where(and(here, eq(driveHomes.googleId, row.googleId)))
            : await db
                .insert(driveHomes)
                .values({
                  id: crypto.randomUUID(),
                  userId,
                  project: of?.id ?? null,
                  googleId,
                })
                .onConflictDoNothing();
          return meta.changes > 0;
        },
        again: Effect.suspend(() => homeOf(of)),
      });
    });

  /** The folder in Google for one of here, whose rights were checked. */
  const folderOf = (id: string): Made =>
    id === Root
      ? homeOf(project)
      : Effect.gen(function* () {
          const here = and(
            eq(driveEntries.id, id),
            eq(driveEntries.userId, userId),
          );
          const [row] = yield* attempt(() =>
            db.select().from(driveEntries).where(here).limit(1),
          );
          if (!row) return yield* new Unavailable({ message: "No folder" });
          return yield* ensure({
            known: row.googleId,
            name: row.name,
            parent: folderOf(row.folder),
            keep: async (googleId) => {
              const { meta } = await db
                .update(driveEntries)
                .set({ googleId })
                .where(
                  and(here, sql`${driveEntries.googleId} is ${row.googleId}`),
                );
              return meta.changes > 0;
            },
            again: Effect.suspend(() => folderOf(id)),
          });
        });

  return { folderOf };
}
