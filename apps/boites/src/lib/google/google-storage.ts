import type { GoogleContents } from "@shikanime-studio/vfs/google";
import type { Storage } from "../storage";
import type { Store } from "../store";
import { Unavailable } from "@shikanime-studio/vfs";
import { GoogleRoot } from "@shikanime-studio/vfs/google";
import { PartSize } from "@shikanime-studio/vfs/server";
import { and, eq, sql } from "drizzle-orm";
import { Effect, Stream } from "effect";
import { people } from "../../schema";
import { attempt } from "../attempt";
import { MostParts } from "../storage";

/**
 * Someone's own Google Drive. Google gives the ids there, so each session has
 * a file of its own. All of them are in one folder, under the names that they
 * were added with, for their owner to find them without us.
 */

/** The folder at the top of their drive. */
export const HomeName = "Boites";

/** Erased one by one: a thousand would take too long to wait for. */
const ErasedAtOnce = 4;

/** The id in Google, and the address for the bytes, which has no spaces. */
const sessionOf = (id: string, address: string): string => `${id} ${address}`;
const partsOf = (session: string | null) => {
  const [id = "", address = ""] = session?.split(" ") ?? [];
  return address === ""
    ? Effect.fail(new Unavailable({ message: "It was not begun to the end." }))
    : Effect.succeed({ id, address });
};

/** What has no folder or no file any more is asked for again. */
const asAway = ({ id }: { readonly id: string }) =>
  Effect.fail(new Unavailable({ message: `Google Drive has no ${id}` }));

export function googleStorage(
  { db }: Pick<Store, "db">,
  person: string,
  google: GoogleContents,
): Storage {
  /** Their folder, made again when they put it in the bin. */
  const home: Effect.Effect<
    string,
    Effect.Error<ReturnType<GoogleContents["makeFolder"]>>
  > = Effect.gen(function* () {
    const [row] = yield* attempt(() =>
      db
        .select({ known: people.googleFolderId })
        .from(people)
        .where(eq(people.id, person))
        .limit(1),
    );
    const known = row?.known ?? null;
    if (known !== null && (yield* google.isThere(known))) return known;
    const made = yield* google.makeFolder(GoogleRoot, HomeName);
    const { meta } = yield* attempt(() =>
      db
        .update(people)
        .set({ googleFolderId: made })
        .where(
          and(eq(people.id, person), sql`${people.googleFolderId} is ${known}`),
        ),
    );
    if (meta.changes > 0) return made;
    // Two files at once, and the folder of the other one is there.
    yield* Effect.ignore(google.discard(made));
    return yield* home;
  });

  return {
    largest: MostParts * PartSize,
    together: 1,
    room: Effect.map(google.room, ({ used, limit }) => ({
      used,
      quota: limit,
    })),
    open: ({ name, size }) =>
      Effect.gen(function* () {
        const folder = yield* home;
        const id = yield* google.newId;
        const address = yield* google.begin({ id, folder, name, size });
        return address === null
          ? yield* new Unavailable({ message: "Google Drive gave an old id." })
          : sessionOf(id, address);
      }).pipe(Effect.catchTag("NotFound", asAway)),
    fill: ({ size, session }, part, bytes) =>
      Effect.flatMap(partsOf(session), ({ address }) =>
        google.sendPart(address, size, {
          from: part * PartSize,
          bytes: new Uint8Array(bytes),
        }),
      ).pipe(Effect.as("")),
    finish: ({ size, session }) =>
      Effect.gen(function* () {
        const { id, address } = yield* partsOf(session);
        // Its last part made the file, but this one has none.
        if (size === 0) {
          yield* google.sendPart(address, size, {
            from: 0,
            bytes: new Uint8Array(),
          });
        }
        return id;
      }).pipe(
        Effect.catchTag("Full", () =>
          Effect.fail(new Unavailable({ message: "Google Drive is full." })),
        ),
      ),
    giveUp: ({ session }) =>
      session === null
        ? Effect.void
        : Effect.flatMap(partsOf(session), ({ id, address }) =>
            Effect.andThen(google.forget(address), google.discard(id)),
          ),
    read: ({ storageName }, part) =>
      storageName === null
        ? Effect.succeed(null)
        : google.read(storageName, part).pipe(
            Effect.map((body) =>
              Stream.fromReadableStream({
                evaluate: () => body,
                onError: () =>
                  new Unavailable({ message: "The file was cut off." }),
              }),
            ),
            Effect.catchTag("NotFound", () => Effect.succeed(null)),
          ),
    erase: (contents) =>
      Effect.forEach(
        contents.flatMap(({ storageName }) => storageName ?? []),
        google.discard,
        { concurrency: ErasedAtOnce, discard: true },
      ),
  };
}
