import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "../edits/edits";
import type { Touched } from "./chat";
import { Effect, Equal, Option, Record, Schema } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { editsOf, photoOf } from "../assistant/assistant-photos";
import { isSaved, shownVersion } from "../edits/edits";

/** What an ask is at work on, and what it has changed so far. */

/** What a model calls the photo that the ask is about. */
export const OnScreen = "on-screen";

export interface Work {
  /** The photo that the ask began with, or that it showed since. */
  readonly photo: string;
  /** The version of each photo that the model knows of. */
  readonly known: ReadonlyMap<string, string>;
  /** Where each photo was before the ask changed it. */
  readonly before: ReadonlyMap<string, string>;
  /** Whether the person edited a photo meanwhile, which ends the ask. */
  readonly who: "assistant" | "person";
  /** Once the person said no, they are not asked again for this. */
  readonly look: "unasked" | "no";
}

export const workOn = (photo: string, version: string): Work => ({
  ...{ photo, known: new Map([[photo, version]]), before: new Map() },
  ...{ who: "assistant", look: "unasked" },
});

export const workAtom = keepAlive(make<Work>(workOn("", "")));

/** Where the edits of some photos are. Null for one that was never edited. */
export const versionsOf = Effect.fnUntraced(function* (
  registry: AtomRegistry,
  photos: Iterable<string>,
) {
  const found = yield* Effect.forEach(new Set(photos), (photo) =>
    photoOf(registry, photo).pipe(
      Effect.flatMap(({ item }) => editsOf(registry, item)),
      Effect.map((edits) => [[photo, edits]] as const),
      // Whoever uses the photo next says what is wrong with it.
      Effect.orElseSucceed(() => []),
    ),
  );
  return new Map<string, PhotoEdits | null>(found.flat());
});

const idOf = (edits: PhotoEdits | null | undefined) =>
  edits ? shownVersion(edits).id : undefined;

/** Whether a photo is at this version, with nothing done since. */
const isAt = (edits: PhotoEdits | null | undefined, version: string) =>
  edits ? isSaved(edits) && idOf(edits) === version : false;

const original = ({ versions }: PhotoEdits) =>
  versions.find(({ parent }) => parent === null)?.id;

/** Whether a photo looks as it did in this version, whatever was in between. */
const looksAs = (edits: PhotoEdits, version: string): boolean =>
  edits.versions.some(
    ({ id, stack }) =>
      id === version && Equal.equals(stack, shownVersion(edits).stack),
  );

/** The work after a tool ran, with how the photos were before and are now. */
export function worked(
  work: Work,
  before: ReadonlyMap<string, PhotoEdits | null>,
  after: ReadonlyMap<string, PhotoEdits | null>,
): Work {
  const known = new Map(work.known);
  const first = new Map(work.before);
  for (const [photo, edits] of after) {
    const now = idOf(edits);
    if (!edits || now === undefined) continue;
    const was = idOf(before.get(photo)) ?? original(edits);
    known.set(photo, now);
    const began = first.get(photo) ?? was;
    if (began === undefined) continue;
    // What was changed and then changed back leaves nothing to undo.
    if (looksAs(edits, began)) first.delete(photo);
    else first.set(photo, began);
  }
  return { ...work, known, before: first };
}

/** Whether a photo is no longer as the model knows it. */
export const isOvertaken = (
  { known }: Work,
  now: ReadonlyMap<string, PhotoEdits | null>,
): boolean =>
  [...now].some(([photo, edits]) => {
    const last = known.get(photo);
    return last !== undefined && edits !== null && !isAt(edits, last);
  });

/** The photos that came out of it in another version. */
export const touchedBy = ({ known, before }: Work): readonly Touched[] =>
  [...before].flatMap(([photo, was]) => {
    const after = known.get(photo);
    return after === undefined || after === was
      ? []
      : [{ photo, before: was, after }];
  });

/** Whether all photos are still as an answer left them. */
export const isAsLeft = (
  touched: readonly Touched[],
  now: ReadonlyMap<string, PhotoEdits | null>,
): boolean => touched.every(({ photo, after }) => isAt(now.get(photo), after));

/** Where a tool is told of photos. */
const PhotoFields: ReadonlySet<string> = new Set([
  ...["photo", "from", "to", "photos"],
]);
export type Input = Readonly<Record<string, unknown>>;
const isNames = Schema.is(Schema.Array(Schema.String));

export const photosIn = (input: Input): readonly string[] =>
  Object.entries(input).flatMap(([field, value]) => {
    if (!PhotoFields.has(field)) return [];
    if (typeof value === "string") return [value];
    return isNames(value) ? value : [];
  });

/** The same, with other names for its photos. */
export const withPhotos = (
  input: Input,
  rename: (photo: string) => string,
): Input =>
  Record.map(input, (value, field) => {
    if (!PhotoFields.has(field)) return value;
    if (typeof value === "string") return rename(value);
    return isNames(value) ? value.map(rename) : value;
  });

/** What is said of a photo, with its name left out. */
export const withoutName = (text: string, photo: string): string =>
  Option.match(
    Option.liftPredicate(photo, (name) => name !== ""),
    {
      onNone: () => text,
      onSome: (name) =>
        text
          .replaceAll(JSON.stringify(name).slice(1, -1), OnScreen)
          .replaceAll(name, OnScreen),
    },
  );
