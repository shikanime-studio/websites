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

/** The folder that is known for them, or null. */
const knownHome = (db: Store["db"], person: string) =>
  Effect.map(
    attempt(() =>
      db
        .select({ known: people.googleFolderId })
        .from(people)
        .where(eq(people.id, person))
        .limit(1),
    ),
    ([row]) => row?.known ?? null,
  );

/** Whether `made` is their folder now, and no other one since `known`. */
const claimHome = (
  db: Store["db"],
  person: string,
  { known, made }: { readonly known: string | null; readonly made: string },
) =>
  Effect.map(
    attempt(() =>
      db
        .update(people)
        .set({ googleFolderId: made })
        .where(
          and(eq(people.id, person), sql`${people.googleFolderId} is ${known}`),
        ),
    ),
    ({ meta }) => meta.changes > 0,
  );

/** Their folder, made again when they put it in the bin. */
const homeOf = (
  db: Store["db"],
  person: string,
  google: GoogleContents,
): Effect.Effect<
  string,
  Effect.Error<ReturnType<GoogleContents["makeFolder"]>>
> =>
  Effect.gen(function* () {
    const known = yield* knownHome(db, person);
    if (known !== null && (yield* google.isThere(known))) return known;
    const made = yield* google.makeFolder(GoogleRoot, HomeName);
    if (yield* claimHome(db, person, { known, made })) return made;
    // Two files at once, and the folder of the other one is there.
    yield* Effect.ignore(google.discard(made));
    return yield* homeOf(db, person, google);
  });

type Home = ReturnType<typeof homeOf>;

const openIn = (google: GoogleContents, home: Home): Storage["open"] =>
  Effect.fnUntraced(
    function* ({ name, size }) {
      const folder = yield* home;
      const id = yield* google.newId;
      const address = yield* google.begin({ id, folder, name, size });
      return address === null
        ? yield* new Unavailable({ message: "Google Drive gave an old id." })
        : sessionOf(id, address);
    },
    Effect.catchTag("NotFound", asAway),
  );

const finishAt = (google: GoogleContents): Storage["finish"] =>
  Effect.fnUntraced(
    function* ({ size, session }) {
      const { id, address } = yield* partsOf(session);
      // Its last part made the file, but this one has none.
      if (size === 0) {
        yield* google.sendPart(address, size, {
          from: 0,
          bytes: new Uint8Array(),
        });
      }
      return id;
    },
    Effect.catchTag("Full", () =>
      Effect.fail(new Unavailable({ message: "Google Drive is full." })),
    ),
  );

const readFrom =
  (google: GoogleContents): Storage["read"] =>
  ({ storageName }, part) =>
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
        );

export const googleStorage = (
  { db }: Pick<Store, "db">,
  person: string,
  google: GoogleContents,
): Storage => ({
  largest: MostParts * PartSize,
  together: 1,
  room: Effect.map(google.room, ({ used, limit }) => ({ used, quota: limit })),
  open: openIn(google, homeOf(db, person, google)),
  fill: ({ size, session }, part, bytes) =>
    Effect.flatMap(partsOf(session), ({ address }) =>
      google.sendPart(address, size, {
        from: part * PartSize,
        bytes: new Uint8Array(bytes),
      }),
    ).pipe(Effect.as("")),
  finish: finishAt(google),
  giveUp: ({ session }) =>
    session === null
      ? Effect.void
      : Effect.flatMap(partsOf(session), ({ id, address }) =>
          Effect.andThen(google.forget(address), google.discard(id)),
        ),
  read: readFrom(google),
  erase: (contents) =>
    Effect.forEach(
      contents.flatMap(({ storageName }) => storageName ?? []),
      google.discard,
      { concurrency: ErasedAtOnce, discard: true },
    ),
});
