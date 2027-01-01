import type { PhotoEdits, Stamp, Version } from "./edits";
import { Equal, Schema } from "effect";

/**
 * What is known of the versions that matter: which are pinned, a title and a
 * note on each, and which were exported. A version is never rewritten, so this stands beside
 * them.
 *
 * Every mark says when it was made, and the latest one of a version counts. So
 * unpinning and emptying a note leave a mark too: without it, another device
 * that still has the pin or the note would bring it back.
 */

const markFields = {
  /** The id of the version it is on. */
  version: Schema.String,
  at: Schema.Finite,
};

export const PinSchema = Schema.Struct({
  ...markFields,
  state: Schema.Literals(["pinned", "unpinned"]),
});
/** An empty text is no note. */
export const NoteSchema = Schema.Struct({ ...markFields, text: Schema.String });

/** What someone called a version. An empty one has the name of its changes. */
export const TitleSchema = Schema.Struct({
  ...markFields,
  text: Schema.String,
});

/** That a photo was exported with the edits it had then. */
export const ExportMarkSchema = Schema.Struct(markFields);

type Pin = typeof PinSchema.Type;
type Note = typeof NoteSchema.Type;
type Title = typeof TitleSchema.Type;
type ExportMark = typeof ExportMarkSchema.Type;
type Mark = Pin | Note | Title | ExportMark;
export type PinState = Pin["state"];

const markOn = <M extends Mark>(
  marks: readonly M[] | undefined,
  version: string,
): M | undefined => marks?.find((mark) => mark.version === version);

const said = (mark: Mark): string =>
  "state" in mark ? mark.state : "text" in mark ? mark.text : "";

/** The latest one, and the same one everywhere if both are as late. */
const latest = <M extends Mark>(a: M, b: M): M =>
  a.at === b.at ? (said(a) < said(b) ? b : a) : a.at < b.at ? b : a;

/** One mark for each version, in the same order whoever merges. */
function merged<M extends Mark>(
  ...sides: ReadonlyArray<readonly M[] | undefined>
): readonly M[] {
  const byVersion = new Map<string, M>();
  for (const mark of sides.flatMap((marks) => marks ?? [])) {
    const known = byVersion.get(mark.version);
    byVersion.set(mark.version, known ? latest(known, mark) : mark);
  }
  return [...byVersion.values()].sort((a, b) =>
    a.version < b.version ? -1 : 1,
  );
}

type Marks = Pick<PhotoEdits, "pins" | "notes" | "titles" | "exports">;

export const hasMarks = (marks: Marks): boolean =>
  [marks.pins, marks.notes, marks.titles, marks.exports].some(
    (all) => all !== undefined,
  );

/** The marks of both sides. */
export function mergeMarks(a: Marks, b: Marks): Marks {
  const pins = merged(a.pins, b.pins);
  const notes = merged(a.notes, b.notes);
  const titles = merged(a.titles, b.titles);
  const exports = merged(a.exports, b.exports);
  return {
    ...(pins.length > 0 && { pins }),
    ...(notes.length > 0 && { notes }),
    ...(titles.length > 0 && { titles }),
    ...(exports.length > 0 && { exports }),
  };
}

export const sameMarks = (a: Marks, b: Marks): boolean =>
  Equal.equals(mergeMarks(a, {}), mergeMarks(b, {}));

/** Later than what it replaces, also when that is from a clock that is ahead. */
const after = (mark: Mark | undefined, { now }: Stamp): number =>
  mark === undefined ? now() : Math.max(now(), mark.at + 1);

export const isPinned = ({ pins }: Marks, version: string): boolean =>
  markOn(pins, version)?.state === "pinned";

/** The note on a version, as it was written. */
export const noteOn = ({ notes }: Marks, version: string): string =>
  markOn(notes, version)?.text ?? "";

/** What someone called a version, or nothing. */
export const titleOn = (
  { titles }: Pick<Marks, "titles">,
  version: string,
): string => markOn(titles, version)?.text ?? "";

/** When a version was last exported, if it was. */
export const exportedAt = (
  { exports }: Marks,
  version: string,
): number | undefined => markOn(exports, version)?.at;

export const markExported = (
  edits: PhotoEdits,
  version: string,
  at: number,
): PhotoEdits => ({
  ...edits,
  exports: merged(edits.exports, [{ version, at }]),
});

export function pinVersion(
  edits: PhotoEdits,
  version: string,
  state: PinState,
  stamp: Stamp,
): PhotoEdits {
  if (isPinned(edits, version) === (state === "pinned")) return edits;
  const pin = { version, state, at: after(markOn(edits.pins, version), stamp) };
  return { ...edits, pins: merged(edits.pins, [pin]) };
}

export function writeNote(
  edits: PhotoEdits,
  version: string,
  text: string,
  stamp: Stamp,
): PhotoEdits {
  if (noteOn(edits, version) === text) return edits;
  const note = {
    version,
    text,
    at: after(markOn(edits.notes, version), stamp),
  };
  return { ...edits, notes: merged(edits.notes, [note]) };
}

/** Calls a version something else. Without any words, it is as before. */
export function writeTitle(
  edits: PhotoEdits,
  version: string,
  typed: string,
  stamp: Stamp,
): PhotoEdits {
  const text = typed.trim();
  if (titleOn(edits, version) === text) return edits;
  const title = {
    version,
    text,
    at: after(markOn(edits.titles, version), stamp),
  };
  return { ...edits, titles: merged(edits.titles, [title]) };
}

/** The pinned versions of every fork, newest first. */
export const pinnedVersions = (
  edits: Omit<PhotoEdits, "draft">,
): readonly Version[] =>
  edits.versions
    .filter(({ id }) => isPinned(edits, id))
    .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1));
