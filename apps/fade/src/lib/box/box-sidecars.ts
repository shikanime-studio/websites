import type { FileEntry, Vfs } from "@shikanime-studio/vfs";
import type { KeyValueStoreError } from "effect/persistence/KeyValueStore";
import type { PhotoEdits } from "../edits/edits";
import type { Rating, RatingChange } from "../ratings/ratings";
import type { drawForBox } from "./draw-for-box";
import {
  changed,
  changeTiffNotes,
  emptyPacket,
  marksOfPacket,
  NotesDamaged,
  ratePacket,
  withRoom,
  xmpOfTiff,
} from "@shikanime-studio/images";
import { Bytes } from "@shikanime-studio/std";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect, Result } from "effect";
import { PAGE_POLICY } from "../config";
import { isOvertaken } from "../drive/folders";
import { isSaved, withoutDraft } from "../edits/edits";
import { isUntouched, sameEdits, sameHistory } from "../edits/edits-merge";
import { editsInSidecar, notesWith } from "../edits/sidecar-edits";
import { SidecarEnding } from "../photos/fs";
import { NotRated } from "../ratings/ratings";
import { isSameRating, mergeRating, ratingChange } from "./box-ratings";

/**
 * Has the TIFF of a photo in the box and this device say the same about it. Two
 * devices that write it at once both keep their edits: the second is refused,
 * reads again, and puts them together. Its picture is small, as many people
 * share the room there is.
 */

type Files = typeof Vfs.Service;
type FileBytes = Uint8Array<ArrayBuffer>;

/** Why a photo could not be drawn, which can also be that it is away. */
export type DrawFailure = Effect.Error<ReturnType<typeof drawForBox>>;

/** What this device knows of photos, by the keys of those. */
export interface Device<R = never> {
  readonly edits: (
    key: string,
  ) => Effect.Effect<PhotoEdits | undefined, KeyValueStoreError, R>;
  /** Answers with all that it has after that. */
  readonly takeEdits: (
    key: string,
    theirs: PhotoEdits,
  ) => Effect.Effect<PhotoEdits, KeyValueStoreError, R>;
  readonly rating: (key: string) => Effect.Effect<Rating>;
  readonly takeRating: (
    key: string,
    change: RatingChange,
  ) => Effect.Effect<void>;
  /** A photo as it looks with its edits, small, as a TIFF with these notes. */
  readonly draw: (
    key: string,
    edits: PhotoEdits | undefined,
    notes: FileBytes,
  ) => Effect.Effect<Blob, DrawFailure, R>;
}

/** A photo, with the files that go together under one name in the box. */
export interface BoxPhoto {
  /** Its name there, without an ending. */
  readonly base: string;
  /** What its rating is kept under. */
  readonly key: string;
  readonly files: ReadonlyArray<{
    readonly key: string;
    readonly fileName: string;
  }>;
}

/** What both sides said, so that it is not read again. */
interface Same {
  readonly revision: string | null;
  readonly rating: Rating;
  readonly edits: ReadonlyMap<string, PhotoEdits>;
}

/** What is known of the photos of one box, for as long as it is open. */
export interface Memory {
  readonly same: Map<string, Same>;
  /** By the keys of photos. It lasts longer than the page. */
  readonly agreed: Map<string, Rating>;
}

export interface Box {
  readonly id: string;
  readonly vfs: Files;
  /** Whether this person may write in it. */
  readonly mayChange: boolean;
}

export const sidecarName = (base: string): string => `${base}${SidecarEnding}`;

type Edited = ReadonlyMap<string, PhotoEdits>;

const isBlank = (edits: PhotoEdits) => isUntouched(edits) && isSaved(edits);

/** The edits here. Someone who only looked at a photo has none to keep. */
const editsOn = <R>({ files }: BoxPhoto, device: Device<R>) =>
  Effect.map(
    Effect.forEach(files, ({ key }) =>
      Effect.map(device.edits(key), (edits) => [key, edits] as const),
    ),
    (all): Edited =>
      new Map(
        all.flatMap(([key, edits]) =>
          edits && !isBlank(edits) ? [[key, edits] as const] : [],
        ),
      ),
  );

const isKnown = (before: Same | undefined, now: Same): boolean =>
  before?.revision === now.revision &&
  isSameRating(before.rating, now.rating) &&
  [...now.edits].every(([key, edits]) => {
    const known = before.edits.get(key);
    return known !== undefined && sameEdits(edits, known);
  });

interface Held {
  readonly tiff: Blob;
  readonly notes: FileBytes;
}

/** What the box has of a photo already. */
const heldIn = Effect.fnUntraced(function* (vfs: Files, there: FileEntry) {
  const tiff = yield* vfs.file(there.id);
  const notes = yield* xmpOfTiff(tiff);
  if (!notes) return yield* new NotesDamaged({ reason: "It has no notes" });
  const held: Held = { tiff, notes };
  return held;
});

/** The edits that the box has. */
const editsIn = (notes: FileBytes, { id }: Box, { files }: BoxPhoto) =>
  Result.gen(function* () {
    const edited = new Map<string, PhotoEdits>();
    for (const { key, fileName } of files) {
      const owner = { project: id, fileName };
      const { mine } = yield* editsInSidecar(notes, owner, () => true);
      if (mine) edited.set(key, mine);
    }
    return edited;
  });

/**
 * Takes over what the box has, and gives back all edits that there are. Another
 * device makes a version of its draft itself, so this waits for that.
 */
const takeOver = <R>(theirs: Edited, mine: Edited, device: Device<R>) =>
  Effect.map(
    Effect.forEach(
      [...theirs].filter(([, edits]) => !isUntouched(edits)),
      ([key, edits]) =>
        Effect.map(
          device.takeEdits(key, withoutDraft(edits)),
          (all) => [key, all] as const,
        ),
    ),
    (taken): Edited => new Map([...mine, ...taken]),
  );

/**
 * What to put in the box. A draft of another device stays there, unless this one
 * has gone on since: two that are both at work would write over each other.
 */
const withTheirDrafts = (edits: Edited, inBox: Edited, known?: Edited) =>
  new Map(
    Array.from(edits, ([key, own]) => {
      const there = inBox.get(key);
      const last = known?.get(key);
      const isIdle = last ? sameEdits(own, last) : isSaved(own);
      const isTheirs = there && isIdle && sameHistory(own, there);
      return [key, isTheirs ? there : own] as const;
    }),
  );

/** The notes with this rating and these edits, or as they are. */
const noted = (
  notes: FileBytes,
  { id }: Box,
  { files }: BoxPhoto,
  { rating, edits }: Pick<Same, "rating" | "edits">,
) =>
  Result.gen(function* () {
    const theirs = { ...NotRated, ...(yield* marksOfPacket(notes)) };
    const change = yield* ratePacket(notes, ratingChange(theirs, rating));
    let after = change ? changed(notes, change) : notes;
    for (const { key, fileName } of files) {
      const own = edits.get(key);
      if (!own) continue;
      after = yield* notesWith(after, { project: id, fileName }, own);
    }
    return after;
  });

const put = Effect.fnUntraced(function* (
  { vfs }: Box,
  name: string,
  there: FileEntry | undefined,
  tiff: Blob,
) {
  const contents = contentsOf(tiff);
  return there
    ? yield* vfs.replace(there.id, { ...contents, over: there.revision })
    : yield* vfs.create({ folder: vfs.root, name, ...contents });
});

/** The photo that the picture is of: one with edits, if there is any. */
const pictured = ({ files, key }: BoxPhoto, edits: Edited): string =>
  files.find((file) => edits.has(file.key))?.key ?? files[0]?.key ?? key;

const isSameLook = (
  one: PhotoEdits | undefined,
  other: PhotoEdits | undefined,
): boolean => (one && other ? sameEdits(one, other) : one === other);

/** The same picture with other notes. */
const withNotes = Effect.fnUntraced(function* (tiff: Blob, notes: FileBytes) {
  const change = yield* changeTiffNotes(tiff, ({ length }) =>
    Result.succeed({ offset: 0, length, bytes: notes }),
  );
  if (!change) return tiff;
  const { offset, length, bytes } = change;
  return new Blob([tiff.slice(0, offset), bytes, tiff.slice(offset + length)], {
    type: tiff.type,
  });
});

/** The TIFF for the box, drawn again only when the photo looks different. */
const tiffWith = Effect.fnUntraced(function* <R>(
  photo: BoxPhoto,
  held: (Held & { readonly edits: Edited }) | null,
  edits: Edited,
  notes: FileBytes,
  device: Device<R>,
) {
  const key = pictured(photo, edits);
  const own = edits.get(key);
  if (held && isSameLook(own, held.edits.get(key))) {
    return yield* withNotes(held.tiff, notes);
  }
  const roomy = yield* Effect.fromResult(withRoom(notes));
  return yield* device.draw(key, own, roomy);
});

const syncOnce = Effect.fnUntraced(function* <R>(
  box: Box,
  photo: BoxPhoto,
  there: FileEntry | undefined,
  { same, agreed }: Memory,
  device: Device<R>,
) {
  const { base, key } = photo;
  const mine = yield* editsOn(photo, device);
  const rating = yield* device.rating(key);
  const revision = there?.revision ?? null;
  if (isKnown(same.get(base), { revision, rating, edits: mine })) return;

  const held = there ? yield* heldIn(box.vfs, there) : null;
  const before = held?.notes ?? emptyPacket;
  const said = yield* Effect.fromResult(marksOfPacket(before));
  const theirs: Rating = { ...NotRated, ...said };
  const wanted = mergeRating(agreed.get(key) ?? NotRated, rating, theirs);
  const inBox = yield* Effect.fromResult(editsIn(before, box, photo));
  const edits = yield* takeOver(inBox, mine, device);
  if (!isSameRating(wanted, rating)) {
    yield* device.takeRating(key, ratingChange(rating, wanted));
  }

  const all = withTheirDrafts(edits, inBox, same.get(base)?.edits);
  const next = yield* Effect.fromResult(
    noted(before, box, photo, { rating: wanted, edits: all }),
  );
  if (!box.mayChange || Bytes.isSame(next, before)) {
    agreed.set(key, box.mayChange ? wanted : theirs);
    same.set(base, { revision, rating: wanted, edits });
    return;
  }
  const tiff = yield* tiffWith(
    photo,
    held && { ...held, edits: inBox },
    all,
    next,
    device,
  );
  const written = yield* put(box, sidecarName(base), there, tiff);
  agreed.set(key, wanted);
  same.set(base, { revision: written.revision, rating: wanted, edits });
});

/** What the box has under this name by now. */
const lookAgain = ({ vfs }: Box, name: string) =>
  Effect.map(vfs.list(vfs.root), (entries) =>
    entries.find(
      (entry): entry is FileEntry =>
        entry.kind === "file" && entry.name === name,
    ),
  );

export const syncSidecar = Effect.fnUntraced(function* <R>(
  box: Box,
  photo: BoxPhoto,
  listed: FileEntry | undefined,
  memory: Memory,
  device: Device<R>,
) {
  let there = listed;
  yield* Effect.suspend(() => syncOnce(box, photo, there, memory, device)).pipe(
    Effect.tapError((error) =>
      isOvertaken(error)
        ? Effect.map(lookAgain(box, sidecarName(photo.base)), (entry) => {
            there = entry;
          })
        : Effect.void,
    ),
    Effect.retry({ times: PAGE_POLICY.effort.overtaken, while: isOvertaken }),
  );
});
