import type { TiffDirectory, TiffEntry } from "../tiff-directory";
import { Bytes } from "@shikanime-studio/std";
import { Result } from "effect";
import { NotesDamaged } from "../../errors";
import { readDirectory } from "../tiff-directory";
import { BigEndianness, LittleEndianness } from "./exif";

/**
 * Changes single tags of EXIF. What no one here knows stays where it is, such as
 * the notes of the camera, which count from the start of the file. Where a value
 * was taken out there are only zeros, so that nobody finds it again.
 */

/** A value to write, in the order of bytes that the EXIF has. */
export interface TagValue {
  readonly type: number;
  readonly count: number;
  readonly bytes: Uint8Array;
}

/** By their ids. `null` takes a tag out. */
export type TagChanges = ReadonlyMap<number, TagValue | null>;

/** A directory that the first one leads to. */
export interface SubChanges {
  /** The tag that leads there. */
  readonly pointer: number;
  /** All that it has from now on, or only what changes of it. */
  readonly how: "whole" | "part";
  /** `null` takes out all of it. */
  readonly tags: TagChanges | null;
}

export interface ExifChanges {
  readonly main: TagChanges;
  readonly subs: readonly SubChanges[];
}

const [Header, EntryLength, FieldLength] = [8, 12, 4] as const;
const TiffMark = 42;
const LongType = 4;
/** The next directory has the small picture. */
const [PictureAt, PictureLength] = [0x201, 0x202] as const;

/** How many bytes a value of each type takes. */
const Widths: Readonly<Record<number, number>> = {
  ...{ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8 },
  ...{ 11: 4, 12: 8, 13: 4, 129: 1 },
};

const damaged = (reason: string) => new NotesDamaged({ reason });

/** A part of the EXIF, up to `end`. */
interface Range {
  readonly start: number;
  readonly end: number;
}

interface Entry {
  readonly tag: number;
  readonly type: number;
  readonly count: number;
  /** The value, or where it is. */
  readonly field: Uint8Array;
}

/** EXIF while it changes, and what of it is free. */
interface Draft {
  bytes: Uint8Array<ArrayBuffer>;
  free: readonly Range[];
  readonly isLittle: boolean;
}

const even = (at: number): number => at + (at % 2);
const viewOf = ({ buffer, byteOffset, byteLength }: Uint8Array) =>
  new DataView(buffer, byteOffset, byteLength);

const long = (value: number, isLittle: boolean): Uint8Array => {
  const bytes = new Uint8Array(FieldLength);
  viewOf(bytes).setUint32(0, value, isLittle);
  return bytes;
};

/** Ranges that touch are one, where more fits. */
const joined = (ranges: readonly Range[]): readonly Range[] =>
  [...ranges]
    .sort((a, b) => a.start - b.start)
    .reduce((all: readonly Range[], range) => {
      const last = all.at(-1);
      if (!last || range.start > even(last.end)) return [...all, range];
      const end = Math.max(last.end, range.end);
      return [...all.slice(0, -1), { start: last.start, end }];
    }, []);

function release(draft: Draft, range: Range) {
  if (range.start < Header) throw damaged("Its EXIF leads into its start");
  draft.bytes.fill(0, range.start, range.end);
  draft.free = joined([...draft.free, range]);
}

/** Puts bytes where there is room, or behind all there is. Answers where. */
function place(draft: Draft, bytes: Uint8Array): number {
  const { free } = draft;
  const last = free.at(-1);
  const room =
    free.find(({ start, end }) => end - even(start) >= bytes.length) ??
    // What is free at the end can grow.
    (last && even(last.end) >= draft.bytes.length ? last : undefined);
  const start = even(room?.start ?? draft.bytes.length);
  const end = start + bytes.length;
  if (end > draft.bytes.length) {
    const grown = new Uint8Array(end);
    grown.set(draft.bytes);
    draft.bytes = grown;
  }
  draft.bytes.set(bytes, start);
  draft.free = free.flatMap((range) =>
    range !== room
      ? [range]
      : range.end > even(end)
        ? [{ start: even(end), end: range.end }]
        : [],
  );
  return start;
}

const sizeOf = ({ type, count }: Pick<TiffEntry, "type" | "count">) =>
  (Widths[type] ?? 0) * count;

/** Where a value is, unless it is in its entry. */
const rangeOf = (entry: TiffEntry): Range | null =>
  sizeOf(entry) > FieldLength
    ? { start: entry.valueAt, end: entry.valueAt + sizeOf(entry) }
    : null;

interface Found {
  readonly start: number;
  readonly directory: TiffDirectory;
}

/** A directory, all of which is inside and said once. */
function directoryAt(
  bytes: Uint8Array,
  start: number,
  isLittle: boolean,
): Found {
  if (start < Header) throw damaged("Its EXIF leads into its start");
  const view = viewOf(bytes);
  const directory = readDirectory(view, start, { isLittle, longest: 0 });
  if (directory.damaged.size > 0) throw damaged("Its EXIF leads out of it");
  if (directory.entries.size !== view.getUint16(start, isLittle)) {
    throw damaged("Its EXIF says something twice");
  }
  // How long such a value is, and what lies under it, nobody can say.
  if ([...directory.entries.values()].some(({ type }) => !Widths[type])) {
    throw damaged("Its EXIF has a value of no known type");
  }
  return { start, directory };
}

const entriesOf = (bytes: Uint8Array, { directory }: Found): readonly Entry[] =>
  Array.from(directory.entries, ([tag, { at, type, count }]) => ({
    ...{ tag, type, count },
    field: bytes.slice(at + EntryLength - FieldLength, at + EntryLength),
  }));

const lengthOf = (count: number): number => 2 + count * EntryLength + 4;

/** Nothing of it may be found again. */
function wipe(draft: Draft, { start, directory }: Found, tags?: TagChanges) {
  for (const [tag, entry] of directory.entries) {
    const range = rangeOf(entry);
    if (range && (!tags || tags.has(tag))) release(draft, range);
  }
  const end = Math.min(
    start + lengthOf(directory.entries.size),
    draft.bytes.length,
  );
  release(draft, { start, end });
}

function put(draft: Draft, tag: number, { type, count, bytes }: TagValue) {
  if (bytes.length > FieldLength) {
    const field = long(place(draft, bytes), draft.isLittle);
    return { tag, type, count, field };
  }
  const field = new Uint8Array(FieldLength);
  field.set(bytes);
  return { tag, type, count, field };
}

/** A directory as it is in the file. Readers expect its tags in order. */
function laidOut(entries: readonly Entry[], next: number, isLittle: boolean) {
  const bytes = new Uint8Array(lengthOf(entries.length));
  const view = viewOf(bytes);
  view.setUint16(0, entries.length, isLittle);
  [...entries]
    .sort((a, b) => a.tag - b.tag)
    .forEach(({ tag, type, count, field }, i) => {
      const at = 2 + i * EntryLength;
      view.setUint16(at, tag, isLittle);
      view.setUint16(at + 2, type, isLittle);
      view.setUint32(at + 4, count, isLittle);
      bytes.set(field, at + 8);
    });
  view.setUint32(bytes.length - 4, next, isLittle);
  return bytes;
}

/** Writes a directory with these changes. Answers where it is now. */
function rewrite(draft: Draft, found: Found | null, changes: TagChanges) {
  const before = found ? entriesOf(draft.bytes, found) : [];
  if (found) wipe(draft, found, changes);
  const kept = before.filter(({ tag }) => !changes.has(tag));
  const added = Array.from(changes, ([tag, value]) =>
    value ? [put(draft, tag, value)] : [],
  ).flat();
  const next = found?.directory.next ?? 0;
  return place(draft, laidOut([...kept, ...added], next, draft.isLittle));
}

/** The directory that a tag leads to, if there is one. */
function subAt(bytes: Uint8Array, main: Found, tag: number, isLittle: boolean) {
  const entry = main.directory.entries.get(tag);
  if (!entry) return null;
  const at = viewOf(bytes).getUint32(entry.valueAt, isLittle);
  return directoryAt(bytes, at, isLittle);
}

/** Changes a directory. Answers how the first one has to lead there. */
function changeSub(
  draft: Draft,
  main: Found,
  { pointer, how, tags }: SubChanges,
): TagChanges {
  const { isLittle } = draft;
  const found = subAt(draft.bytes, main, pointer, isLittle);
  if (tags === null || how === "whole") {
    if (found) wipe(draft, found);
  }
  if (tags === null) return new Map([[pointer, null]]);
  const at = rewrite(draft, how === "whole" ? null : found, tags);
  const value = { type: LongType, count: 1, bytes: long(at, isLittle) };
  return new Map([[pointer, value]]);
}

interface Opened {
  readonly isLittle: boolean;
  readonly main: Found;
}

function open(bytes: Uint8Array): Opened {
  const view = viewOf(bytes);
  const order = view.getUint16(0);
  const isLittle = order === LittleEndianness;
  const isTiff =
    (isLittle || order === BigEndianness) &&
    view.getUint16(2, isLittle) === TiffMark;
  if (!isTiff) throw damaged("It does not start like EXIF");
  const start = view.getUint32(4, isLittle);
  return { isLittle, main: directoryAt(bytes, start, isLittle) };
}

/** Where the bytes of a value are, also of one in its entry. */
const bytesOf = (entry: TiffEntry): Range =>
  rangeOf(entry) ?? {
    start: entry.at + EntryLength - FieldLength,
    end: entry.at + EntryLength,
  };

interface Saying {
  /** Tells the directories apart. */
  readonly name: string;
  readonly isMeant: (tag: number) => boolean;
}

/** What something says: what kind of value, and its bytes. */
interface Said {
  readonly kind: string;
  readonly bytes: Uint8Array;
}

/** What tags of a directory say. */
const saidIn = (
  bytes: Uint8Array,
  { directory }: Found,
  { name, isMeant }: Saying,
): ReadonlyArray<readonly [name: string, said: Said]> =>
  Array.from(directory.entries)
    .filter(([tag]) => isMeant(tag))
    .map(([tag, entry]) => {
      const { start, end } = bytesOf(entry);
      const kind = `${entry.type} ${entry.count}`;
      return [
        `${name} ${tag}`,
        { kind, bytes: bytes.subarray(start, end) },
      ] as const;
    });

/** What the small picture is, which an app shows in a list. */
function pictureIn(bytes: Uint8Array, found: Found, isLittle: boolean): Said {
  const [at, length] = [PictureAt, PictureLength].map((tag) => {
    const entry = found.directory.entries.get(tag);
    return entry ? viewOf(bytes).getUint32(entry.valueAt, isLittle) : 0;
  });
  return {
    kind: "picture",
    bytes: bytes.subarray(at, (at ?? 0) + (length ?? 0)),
  };
}

/** What a directory says that stays, next to what changes of it. */
function othersOf(
  bytes: Uint8Array,
  { isLittle, main }: Opened,
  { pointer, how, tags }: SubChanges,
) {
  const found = subAt(bytes, main, pointer, isLittle);
  if (!found || !tags || how === "whole") return [];
  const isMeant = (tag: number) => !tags.has(tag);
  return saidIn(bytes, found, { name: `${pointer}`, isMeant });
}

/** What the directory of the small picture says, and that picture. */
function smallIn(bytes: Uint8Array, { isLittle, main }: Opened) {
  const { next } = main.directory;
  if (next === 0) return [];
  const small = directoryAt(bytes, next, isLittle);
  return [
    ...saidIn(bytes, small, { name: "small", isMeant: () => true }),
    ["picture", pictureIn(bytes, small, isLittle)] as const,
  ];
}

/** All that is said, but for what is to change. */
function othersIn(bytes: Uint8Array, { main: changes, subs }: ExifChanges) {
  const opened = open(bytes);
  const pointers = new Set(subs.map(({ pointer }) => pointer));
  const isMeant = (tag: number) => !changes.has(tag) && !pointers.has(tag);
  return new Map([
    ...saidIn(bytes, opened.main, { name: "main", isMeant }),
    ...subs.flatMap((sub) => othersOf(bytes, opened, sub)),
    ...smallIn(bytes, opened),
  ]);
}

/** Whether tags say what they were to say. */
const hasTags = (bytes: Uint8Array, { directory }: Found, tags: TagChanges) =>
  [...tags].every(([tag, value]) => {
    const entry = directory.entries.get(tag);
    if (!value || !entry) return !value && !entry;
    const { start } = bytesOf(entry);
    const said = bytes.subarray(start, start + value.bytes.length);
    return entry.count === value.count && Bytes.isSame(said, value.bytes);
  });

function hasChanges(bytes: Uint8Array, { main: tags, subs }: ExifChanges) {
  const { isLittle, main } = open(bytes);
  return (
    hasTags(bytes, main, tags) &&
    subs.every((sub) => {
      const found = subAt(bytes, main, sub.pointer, isLittle);
      if (!found || !sub.tags) return !found && !sub.tags;
      return hasTags(bytes, found, sub.tags);
    })
  );
}

const isSame = (
  one: ReadonlyMap<string, Said>,
  other: ReadonlyMap<string, Said>,
): boolean =>
  one.size === other.size &&
  [...one].every(([key, { kind, bytes }]) => {
    const now = other.get(key);
    return now?.kind === kind && Bytes.isSame(now.bytes, bytes);
  });

function edited(tiff: Uint8Array, changes: ExifChanges) {
  const before = othersIn(tiff, changes);
  const { isLittle, main } = open(tiff);
  const draft: Draft = { bytes: new Uint8Array(tiff), free: [], isLittle };
  const all = new Map([
    ...changes.main,
    ...changes.subs.flatMap((sub) => [...changeSub(draft, main, sub)]),
  ]);
  const start = rewrite(draft, main, all);
  draft.bytes.set(long(start, isLittle), 4);
  // Values of an odd file can lie over each other.
  const { bytes } = draft;
  if (
    !isSame(before, othersIn(bytes, changes)) ||
    !hasChanges(bytes, changes)
  ) {
    throw damaged("Its EXIF has values over each other");
  }
  return bytes;
}

/** EXIF with these changes. It may be longer than before. */
export const editExif = (
  tiff: Uint8Array,
  changes: ExifChanges,
): Result.Result<Uint8Array<ArrayBuffer>, NotesDamaged> =>
  Result.try({
    try: () => edited(tiff, changes),
    catch: (cause) =>
      cause instanceof NotesDamaged ? cause : damaged(String(cause)),
  });

/** In which order of bytes values have to be. */
export const isLittleExif = (tiff: Uint8Array): boolean =>
  tiff[0] === (LittleEndianness & 0xff);

/** EXIF that says nothing yet. */
export const emptyExif = (() => {
  const bytes = new Uint8Array(Header + lengthOf(0));
  const view = viewOf(bytes);
  view.setUint16(0, BigEndianness);
  view.setUint16(2, TiffMark);
  view.setUint32(4, Header);
  return bytes;
})();
