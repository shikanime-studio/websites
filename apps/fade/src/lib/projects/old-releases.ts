import { Effect, Option, Schema } from "effect";
import { makeDatabase } from "../database";
import { GraphSchema } from "../edits/edit-graph";

/**
 * What Fade kept of each export of a project before, one record for each. Their
 * looks become pinned versions: see `old-releases-atoms.ts`.
 */

const { ask, change } = makeDatabase("fade-releases", ["releases"]);

const isKept = typeof indexedDB !== "undefined";

const OldReleaseSchema = Schema.Struct({
  format: Schema.Literal(1),
  number: Schema.Int,
  /** Null when nobody gave it one. */
  name: Schema.NullOr(Schema.String),
  createdAt: Schema.Finite,
  photos: Schema.Array(
    Schema.Struct({ id: Schema.String, graph: GraphSchema }),
  ),
});
export type OldRelease = typeof OldReleaseSchema.Type;
const read = Schema.decodeUnknownOption(OldReleaseSchema);

const allOf = (project: string) =>
  IDBKeyRange.bound(`${project}/`, `${project}/\uFFFF`);
const isKeys = Schema.is(Schema.Array(Schema.String));

/** Those of a project that still have photos, by their key, the first first. */
export const listOldReleases = Effect.fnUntraced(function* (project: string) {
  if (!isKept) return [];
  const keys = yield* ask("releases", "readonly", (store) =>
    store.getAllKeys(allOf(project)),
  );
  if (!isKeys(keys)) return [];
  const releases = yield* Effect.forEach(keys, (key) =>
    Effect.map(
      ask("releases", "readonly", (store) => store.get(key)),
      (record) =>
        Option.toArray(
          Option.map(read(record), (release) => ({ key, release })),
        ),
    ),
  );
  return releases.flat();
});

/** Takes out the photos that have their look by now, and all of it at the end. */
export const takeFromOldRelease = Effect.fnUntraced(function* (
  key: string,
  taken: ReadonlySet<string>,
) {
  const left = yield* change("releases", key, (record) =>
    Option.getOrUndefined(
      Option.map(read(record), (release) => ({
        ...release,
        photos: release.photos.filter(({ id }) => !taken.has(id)),
      })),
    ),
  );
  if (left?.photos.length === 0) {
    yield* ask("releases", "readwrite", (store) => store.delete(key));
  }
});

/** Deletes all of a project. */
export const forgetOldReleases = (project: string) =>
  ask("releases", "readwrite", (store) => store.delete(allOf(project)));
