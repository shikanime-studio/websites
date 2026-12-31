import type { Origin, ProjectPlace } from "../projects/project-place";
import type { Plan } from "./change-file";
import type { FileItem } from "./fs";
import { NotesDamaged, xmpOfTiff } from "@shikanime-studio/images";
import { browserTurn, contentsOf } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import { changeNotes, revisionOf } from "./change-file";
import { baseName, isSidecar, SidecarEnding } from "./fs";

/**
 * The TIFF beside a photo: how the photo looks with its edits, which any app can
 * open, and in its notes what Fade knows of the photo.
 */

/** A photo whose files were left as they are, and why. */
export interface NotWritten<E> {
  readonly name: string;
  readonly error: E;
}

/** Only one tab writes at a time, and only one photo. */
export const inTurn = browserTurn("fade-photo-ratings");

/** Those that Fade made since a folder was opened, by the names of photos. */
const madeHere = new WeakMap<Origin["vfs"], Map<string, string>>();

const rememberMade = ({ vfs, fileName }: Origin, id: string) => {
  const names = madeHere.get(vfs) ?? new Map<string, string>();
  madeHere.set(vfs, names.set(baseName(fileName), id));
};

/** What the folder of a photo calls its TIFF, if it has one. */
const sidecarOf = (
  place: ProjectPlace,
  item: FileItem,
  { vfs, fileName }: Origin,
): string | undefined => {
  const listed = item.sidecars
    .filter(isSidecar)
    .map(({ id }) => place.originOf(id))
    .find((origin) => origin?.vfs === vfs);
  return listed?.file ?? madeHere.get(vfs)?.get(baseName(fileName));
};

/**
 * What is noted in the TIFF of a photo, or nothing when there is none. One
 * without notes was written by another app, and is not for Fade to change.
 */
export const readSidecar = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  origin: Origin,
) {
  const known = sidecarOf(place, item, origin);
  if (known === undefined) return null;
  const file = yield* origin.vfs.file(known);
  const packet = yield* xmpOfTiff(file);
  return packet ?? (yield* new NotesDamaged({ reason: "It has no notes" }));
});

/** Changes what is noted there. Answers whether there is a TIFF at all. */
export const changeSidecar = Effect.fnUntraced(function* <E>(
  place: ProjectPlace,
  item: FileItem,
  origin: Origin,
  change: Plan<E>,
) {
  const known = sidecarOf(place, item, origin);
  if (known === undefined) return false;
  yield* changeNotes(origin.vfs, known, change);
  return true;
});

/** Puts this TIFF beside the photo, in the place of the one that is there. */
export const writeSidecar = Effect.fnUntraced(function* (
  place: ProjectPlace,
  item: FileItem,
  origin: Origin,
  tiff: Blob,
) {
  const { vfs, fileName } = origin;
  const known = sidecarOf(place, item, origin);
  if (known !== undefined) {
    const over = yield* revisionOf(vfs, known);
    yield* vfs.replace(known, { ...contentsOf(tiff), over });
    return;
  }
  const name = `${baseName(fileName)}${SidecarEnding}`;
  const { id } = yield* vfs.create({
    ...{ folder: vfs.root, name, ...contentsOf(tiff) },
  });
  rememberMade(origin, id);
});
