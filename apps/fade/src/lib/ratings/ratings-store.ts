import type { RatingChange, RatingChanges } from "./ratings";
import { Effect, Option, Schema } from "effect";
import { attempt } from "../attempt";
import { makeDatabase } from "../database";
import { mergeChanges, RatingSchema } from "./ratings";

/**
 * Keeps what was rated in Fade on the device, by what the edits of a photo are
 * kept under. The rest of a rating is what the file says.
 */

const { ask, change } = makeDatabase("fade-ratings", ["ratings"]);

const isKept = typeof indexedDB !== "undefined";

const KeptSchema = Schema.Struct({
  key: Schema.String,
  stars: Schema.optionalKey(RatingSchema.fields.stars),
  flag: Schema.optionalKey(RatingSchema.fields.flag),
});
const decode = Schema.decodeUnknownOption(KeptSchema);

/** What of a list can be read. Another Fade may have written the rest. */
export const readRatings = (kept: unknown): RatingChanges => {
  const ratings = new Map<string, RatingChange>();
  if (!Array.isArray(kept)) return ratings;
  for (const one of kept) {
    const read = decode(one);
    if (Option.isNone(read)) continue;
    const { key, ...rating } = read.value;
    ratings.set(key, rating);
  }
  return ratings;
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

const ratingIn = (note: string | null): RatingChange =>
  Option.match(readNote(note), {
    onNone: () => ({}),
    onSome: ({ key: _, ...rating }) => rating,
  });

/** What a page that closed did not get into the database. */
const readNotes = (): RatingChanges =>
  attempt(
    () =>
      new Map(
        Object.keys(localStorage).flatMap((name) => {
          if (!name.startsWith(Noted)) return [];
          const key = name.slice(Noted.length);
          return [[key, ratingIn(noteOf(key))] as const];
        }),
      ),
    new Map(),
  );

/** Changes what is kept now, which another tab may have changed as well. */
export const saveRating = Effect.fnUntraced(function* (
  key: string,
  changed: RatingChange,
) {
  if (!isKept) return;
  const note = writeNote({ ...ratingIn(noteOf(key)), ...changed, key });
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
  if (!isKept) return new Map<string, RatingChange>();
  const notes = readNotes();
  yield* Effect.forEach(notes, ([key, rating]) => saveRating(key, rating), {
    discard: true,
  });
  const kept = yield* ask("ratings", "readonly", (store) => store.getAll());
  return mergeChanges(readRatings(kept), notes);
});
