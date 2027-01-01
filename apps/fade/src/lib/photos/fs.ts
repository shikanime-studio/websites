import type { FileEntry, ReadError, Vfs } from "@shikanime-studio/vfs";
import type { Place } from "../projects/place";
import { mediaTypeOf } from "@shikanime-studio/preview/media-type";
import { Effect, Schema } from "effect";
import { PAGE_POLICY } from "../config";
import { photoKey } from "../edits/edits-store";
import { typeByFirstBytes } from "./first-bytes";

export interface FileItem {
  /** What the place it is in calls it. */
  readonly id: string;
  /** What its edits are kept under. */
  readonly key: string;
  /** Whether that stays, also when the file is written again. */
  readonly isKeyFixed: boolean;
  readonly name: string;
  /** In bytes. */
  readonly size: number;
  /** How large it was before anything was written into it, if known. */
  readonly addedSize?: number | undefined;
  /** When it was last written. A camera does that when it takes it. */
  readonly modifiedAt: number;
  readonly read: Effect.Effect<File, ReadError>;
  /** The files that go with it: the same name, with another extension. */
  readonly sidecars: ReadonlyArray<FileItem>;
  readonly mimeType: string | undefined;
}

/**
 * Of cameras, but for the two that every app knows. Only here, where a preview
 * costs no download.
 */
const RawTypes: Readonly<Record<string, string>> = {
  nef: "image/x-nikon-nef",
  ...{ cr2: "image/x-canon-cr2", cr3: "image/x-canon-cr3" },
  ...{ dng: "image/x-adobe-dng", orf: "image/x-olympus-orf" },
  rw2: "image/x-panasonic-rw2",
};

const UnreadTypes = new Set(Object.values(RawTypes));

/** Whether it is a photo of a camera whose files nothing here can read. */
export const isUnreadRaw = ({
  mimeType,
}: Pick<FileItem, "mimeType">): boolean =>
  mimeType !== undefined && UnreadTypes.has(mimeType);

const byName = (a: FileItem, b: FileItem) => a.name.localeCompare(b.name);

const Extension = /\.[^.]*$/;
const Media = /^(?:image|video)\//;

/** Ends the name of the file with what Fade knows of a photo, and how it looks. */
export const SidecarEnding = ".fade.tif";

export const isSidecar = ({ name }: Pick<FileItem, "name">): boolean =>
  name.toLowerCase().endsWith(SidecarEnding);

export const baseName = (name: string): string =>
  isSidecar({ name })
    ? name.slice(0, -SidecarEnding.length)
    : name.replace(Extension, "");

export const isPhoto = ({ mimeType }: Pick<FileItem, "mimeType">): boolean =>
  mimeType?.startsWith("image/") ?? false;

/** Something to look at comes before what goes with it. */
const isMedia = ({ mimeType }: FileItem): boolean => Media.test(mimeType ?? "");

function group(items: readonly FileItem[]): FileItem[] {
  const groups = new Map<string, FileItem[]>();
  for (const item of items) {
    const name = baseName(item.name);
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return Array.from(groups.values(), (members) => {
    const primary = members.find(isMedia) ?? members[0]!;
    const others = members.filter((member) => member !== primary);
    return { ...primary, sidecars: others.sort(byName) };
  }).sort(byName);
}

const rawTypeOf = (name: string): string | undefined => {
  const extension = Extension.exec(name)?.[0].slice(1).toLowerCase() ?? "";
  return Object.hasOwn(RawTypes, extension) ? RawTypes[extension] : undefined;
};

/** Whether a file that other programs save is a photo, by its name. */
export const isPhotoName = (name: string): boolean =>
  !isSidecar({ name }) &&
  isPhoto({ mimeType: mediaTypeOf(name) ?? rawTypeOf(name) });

/** What a place knows of its files by itself. */
type Known = Pick<Place, "keyOf" | "addedSizeOf">;

/**
 * What a file is, by its name: opening each file of a large folder takes long.
 * Only one whose name says nothing is told by its first bytes, unless those
 * have to come over a network.
 */
const identify = (
  vfs: typeof Vfs.Service,
  { id, name, size, modifiedAt }: FileEntry,
  { keyOf, addedSizeOf }: Known,
): Effect.Effect<FileItem[]> => {
  const read = vfs.file(id);
  const key = keyOf?.(id) ?? photoKey({ name, size, lastModified: modifiedAt });
  const isKeyFixed = keyOf !== undefined;
  const { isOffline } = vfs.abilities;
  const named = mediaTypeOf(name) ?? (isOffline ? rawTypeOf(name) : undefined);
  const byName =
    named === undefined && isOffline
      ? Effect.flatMap(read, typeByFirstBytes)
      : Effect.succeed(named);
  // It goes with a photo, and is none by itself.
  const type = isSidecar({ name }) ? Effect.succeed(undefined) : byName;
  return type.pipe(
    Effect.map((mimeType) => [
      {
        ...{ id, key, isKeyFixed, name, size, modifiedAt },
        addedSize: addedSizeOf?.(id),
        ...{ read, sidecars: [], mimeType },
      },
    ]),
    Effect.orElseSucceed(() => []),
  );
};

/** Ends the name of a file with the edits of the photo it is named after. */
export const EditsEnding = ".fade.json";

/** What the edits of a photo are kept under, by its file as it is now. */
export const editsKeyOf = ({
  key,
  isKeyFixed,
  read,
}: FileItem): Effect.Effect<string, ReadError> =>
  isKeyFixed ? Effect.succeed(key) : Effect.map(read, photoKey);

/**
 * The files of a place, grouped by name. A file that is gone is left out.
 * `known` is what a place says of them that their files don't.
 */
export const scanPlace = Effect.fnUntraced(function* (
  vfs: typeof Vfs.Service,
  known: Known = {},
) {
  const entries = yield* vfs.list(vfs.root);
  const items = yield* Effect.forEach(
    entries.filter(
      (entry): entry is FileEntry =>
        entry.kind === "file" && !entry.name.endsWith(EditsEnding),
    ),
    (entry) => identify(vfs, entry, known),
    { concurrency: PAGE_POLICY.effort.opened },
  );
  return group(items.flat());
});

/** This browser cannot open folders. */
export class PickerMissing extends Schema.TaggedError<PickerMissing>()(
  "PickerMissing",
  {},
) {}

/** The user closed the picker, which is no reason to say anything. */
export class PickCancelled extends Schema.TaggedError<PickCancelled>()(
  "PickCancelled",
  {},
) {}

export class PickFailed extends Schema.TaggedError<PickFailed>()("PickFailed", {
  cause: Schema.Defect(),
}) {}

/** Whether this browser can open folders. Without, photos can only be copied. */
export const canOpenFolders = (): boolean =>
  typeof window !== "undefined" && "showDirectoryPicker" in window;

/** Ask the user for a folder. Run it in the click, or the browser refuses. */
export const pickDirectory = Effect.gen(function* () {
  if (!canOpenFolders()) {
    return yield* new PickerMissing();
  }
  return yield* Effect.tryPromise({
    try: () => window.showDirectoryPicker(),
    catch: (cause) =>
      cause instanceof DOMException && cause.name === "AbortError"
        ? new PickCancelled()
        : new PickFailed({ cause }),
  });
});

/** What a file is that someone picked, by its name or else its first bytes. */
export const typeOfFile = (file: File): Effect.Effect<string | undefined> => {
  const named = mediaTypeOf(file.name) ?? rawTypeOf(file.name);
  if (named !== undefined) return Effect.succeed(named);
  return typeByFirstBytes(file).pipe(Effect.orElseSucceed(() => undefined));
};

const pick = (
  asked: Readonly<Partial<Pick<HTMLInputElement, "accept" | "multiple">>>,
): Effect.Effect<readonly File[]> =>
  Effect.acquireUseRelease(
    Effect.sync(() => {
      const input = document.createElement("input");
      Object.assign(input, { type: "file", hidden: true, ...asked });
      // Safari only answers for an input that is on the page.
      document.body.appendChild(input);
      return input;
    }),
    (input) =>
      Effect.callback<readonly File[]>((resume) => {
        const answer = () => resume(Effect.succeed([...(input.files ?? [])]));
        input.addEventListener("change", answer);
        input.addEventListener("cancel", answer);
        input.click();
      }),
    (input) => Effect.sync(() => input.remove()),
  );

/**
 * Ask the user for files, where folders cannot be opened. None when they
 * change their mind. Run it in the click, or the browser refuses.
 */
export const pickFiles = pick({ multiple: true });

/** The same for one photo. A RAF is not among images for every browser. */
export const pickFile: Effect.Effect<File | undefined> = Effect.map(
  pick({ accept: "image/*,.raf,.arw" }),
  ([file]) => file,
);

/** The same for the code of a module. */
export const pickCode: Effect.Effect<File | undefined> = Effect.map(
  pick({ accept: "text/javascript,.js,.mjs" }),
  ([file]) => file,
);

/** The same for a picture that any page can show. */
export const pickPicture: Effect.Effect<File | undefined> = Effect.map(
  pick({ accept: "image/*" }),
  ([file]) => file,
);
