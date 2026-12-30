import type { RatingChange, RatingChanges } from "./ratings";
import { Effect, Option, Schema } from "effect";
import { attempt } from "../attempt";
import { makeDatabase } from "../database";
import { mergeChanges, RatingSchema } from "./ratings";

/**
 * Keeps what was rated in Fade on the device, by what the edits of a photo are
 * kept under. The rest of a rating is what the file says.
 */

const { ask, change, drop } = makeDatabase("fade-ratings", ["ratings"]);

const isKept = typeof indexedDB !== "undefined";

const KeptSchema = Schema.Struct({
  key: Schema.String,
  stars: Schema.optionalKey(RatingSchema.fields.stars),
  flag: Schema.optionalKey(RatingSchema.fields.flag),
  /** Until it is written in the file of the photo. */
  goesTo: Schema.optionalKey(Schema.Literal("file")),
});
type Kept = typeof KeptSchema.Type;
const decode = Schema.decodeUnknownOption(KeptSchema);

const ratingOf = ({ key: _, goesTo: __, ...rating }: Kept): RatingChange =>
  rating;

export interface KeptRatings {
  readonly ratings: RatingChanges;
  /** The keys of those that are still to be written in a file. */
  readonly waiting: ReadonlySet<string>;
}

/** What of a list can be read. Another Fade may have written the rest. */
export const readRatings = (kept: unknown): KeptRatings => {
  const all = (Array.isArray(kept) ? kept : []).flatMap((one) =>
    Option.toArray(decode(one)),
  );
  const waiting = all.filter(({ goesTo }) => goesTo !== undefined);
  return {
    ratings: new Map(all.map((one) => [one.key, ratingOf(one)])),
    waiting: new Set(waiting.map(({ key }) => key)),
  };
};

/**
 * A page that closes does not wait for a database. A rating is noted here
 * first, at once, and is taken out when it is in the database.
 */
const Noted = "fade-rating:";
const NoteSchema = Schema.fromJsonString(KeptSchema);
const readNote = Schema.decodeUnknownOption(NoteSchema);
const writeNote = Schema.encodeSync(NoteSchema);

const noteOf = (key: string): string | null =>
  attempt(() => localStorage.getItem(`${Noted}${key}`), null);

const keptIn = (note: string | null): Partial<Kept> =>
  Option.getOrElse(readNote(note), () => ({}));

/** What a page that closed did not get into the database. */
const readNotes = (): readonly Kept[] =>
  attempt(
    () =>
      Object.keys(localStorage).flatMap((name) => {
        if (!name.startsWith(Noted)) return [];
        const key = name.slice(Noted.length);
        return [{ ...keptIn(noteOf(key)), key }];
      }),
    [],
  );

/** Changes what is kept now, which another tab may have changed as well. */
export const saveRating = Effect.fnUntraced(function* ({
  key,
  ...changed
}: Kept) {
  if (!isKept) return;
  const note = writeNote({ ...keptIn(noteOf(key)), ...changed, key });
  attempt(() => localStorage.setItem(`${Noted}${key}`, note), undefined);
  yield* change("ratings", key, (before) => ({
    ...Option.getOrElse(decode(before), () => ({})),
    ...changed,
    key,
  }));
  // Another change may have been noted in the meantime.
  if (noteOf(key) === note) {
    attempt(() => localStorage.removeItem(`${Noted}${key}`), undefined);
  }
});

/** All at once: few photos are rated, and asking for each takes long. */
export const loadRatings = Effect.gen(function* () {
  if (!isKept) return readRatings([]);
  const notes = readNotes();
  yield* Effect.forEach(notes, saveRating, { discard: true });
  const kept = readRatings(
    yield* ask("ratings", "readonly", (store) => store.getAll()),
  );
  const noted = readRatings(notes);
  return {
    ratings: mergeChanges(kept.ratings, noted.ratings),
    waiting: new Set([...kept.waiting, ...noted.waiting]),
  };
});

/** What is kept of one photo now, also from another tab. */
export const loadRating = (key: string) =>
  Effect.map(
    ask("ratings", "readonly", (store) => store.get(key)),
    (kept) => Option.map(decode(kept), ratingOf),
  );

/**
 * Forgets what is in the file by now, so that the file is asked from then on. A
 * change since then stays, and the answer is that there is one.
 */
export const dropRating = (key: string, { stars, flag }: RatingChange) =>
  drop("ratings", key, (kept) =>
    Option.match(decode(kept), {
      onNone: () => true,
      onSome: (now) => now.stars === stars && now.flag === flag,
    }),
  );

/** Leaves it in Fade, for a photo that can't be written to. */
export const keepInFade = (key: string) =>
  change("ratings", key, (kept) =>
    Option.match(decode(kept), {
      onNone: () => undefined,
      onSome: ({ goesTo: _, ...rating }) => rating,
    }),
  );
