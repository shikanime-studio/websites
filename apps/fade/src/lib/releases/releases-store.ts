import type { Batch, Release } from "./releases";
import { Effect, Option, Schema } from "effect";
import { makeDatabase } from "../database";
import { systemStamp } from "../edits/edits";
import {
  createRelease,
  isSameBatch,
  releaseFrom,
  withExport,
} from "./releases";

/** Where releases are kept: one record each, under its project and number. */

const { ask, change } = makeDatabase("fade-releases", ["releases"]);

const isKept = typeof indexedDB !== "undefined";

/** Enough digits that the order of the keys is that of the numbers. */
const Digits = 8;
const keyOf = (project: string, number: number): string =>
  `${project}/${String(number).padStart(Digits, "0")}`;
const allOf = (project: string) =>
  IDBKeyRange.bound(`${project}/`, `${project}/\uFFFF`);

const isKeys = Schema.is(Schema.Array(Schema.String));

/** The highest number, also when it is of a release of a newer Fade. */
const lastNumber = (project: string) =>
  Effect.map(
    ask("releases", "readonly", (store) => store.getAllKeys(allOf(project))),
    (keys) =>
      isKeys(keys) ? Number(keys.at(-1)?.slice(project.length + 1) ?? 0) : 0,
  );

const loadRelease = (project: string, number: number) =>
  Effect.map(
    ask("releases", "readonly", (store) => store.get(keyOf(project, number))),
    releaseFrom,
  );

/** The releases of a project, the latest first. */
export const listReleases = Effect.fnUntraced(function* (project: string) {
  if (!isKept) return [];
  const records = yield* ask("releases", "readonly", (store) =>
    store.getAll(allOf(project)),
  );
  if (!Array.isArray(records)) return [];
  const releases = records.flatMap((record) =>
    Option.toArray(releaseFrom(record)),
  );
  const unread = records.length - releases.length;
  if (unread > 0) {
    yield* Effect.logWarning(`${unread} releases could not be read`);
  }
  return releases.reverse();
});

/**
 * Keeps what was exported. When that is what the latest release has, it is that
 * one again, and otherwise the next. Another tab may take the number in the
 * meantime, and then this looks again.
 */
export const keepRelease = Effect.fnUntraced(function* (
  project: string,
  batch: Batch,
) {
  while (true) {
    const last = yield* lastNumber(project);
    const latest = yield* loadRelease(project, last);
    const isAgain = Option.isSome(latest) && isSameBatch(latest.value, batch);
    const number = isAgain ? last : last + 1;
    const kept = yield* change(
      "releases",
      keyOf(project, number),
      (record): Release | undefined => {
        if (record === undefined) {
          return createRelease(project, number, batch, systemStamp);
        }
        const there = Option.getOrUndefined(releaseFrom(record));
        return there && isSameBatch(there, batch)
          ? withExport(there, batch.options)
          : undefined;
      },
    );
    if (kept) return kept;
  }
});

/** Changes a release as it is by now. Nothing when it is gone. */
export const changeRelease = (
  { project, number }: Pick<Release, "project" | "number">,
  update: (release: Release) => Release,
) =>
  Effect.map(
    change("releases", keyOf(project, number), (record) =>
      Option.getOrUndefined(Option.map(releaseFrom(record), update)),
    ),
    Option.fromUndefinedOr,
  );

/** Deletes all releases of a project. */
export const forgetReleases = (project: string) =>
  ask("releases", "readwrite", (store) => store.delete(allOf(project)));
