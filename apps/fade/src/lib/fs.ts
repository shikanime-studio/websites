/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import { Effect, Schema, Stream } from "effect";
import { fileTypeFromBlob } from "file-type";

export interface FileItem {
  readonly handle: FileSystemFileHandle;
  /** The files that go with it: the same name, with another extension. */
  readonly sidecars: ReadonlyArray<FileItem>;
  readonly mimeType: string | undefined;
}

export class FolderUnreadable extends Schema.TaggedError<FolderUnreadable>()(
  "FolderUnreadable",
  { cause: Schema.Defect() },
) {}

/** Files opened at once to tell their type. */
const Concurrency = 16;

const byName = (a: FileItem, b: FileItem) =>
  a.handle.name.localeCompare(b.handle.name);

const Extension = /\.[^.]*$/;
const Media = /^(?:image|video)\//;

const baseName = (name: string): string => name.replace(Extension, "");

/** Something to look at comes before what goes with it. */
const isMedia = ({ mimeType }: FileItem): boolean =>
  Media.test(mimeType ?? "");

function group(items: readonly FileItem[]): FileItem[] {
  const groups = new Map<string, FileItem[]>();
  for (const item of items) {
    const name = baseName(item.handle.name);
    groups.set(name, [...(groups.get(name) ?? []), item]);
  }
  return Array.from(groups.values(), (members) => {
      const primary = members.find(isMedia) ?? members[0]!;
      const others = members.filter((member) => member !== primary);
      return { ...primary, sidecars: others.sort(byName) };
    })
    .sort(byName);
}

const identify = (handle: FileSystemFileHandle) =>
  Effect.tryPromise(async () => fileTypeFromBlob(await handle.getFile())).pipe(
    Effect.map((type): FileItem[] => [
      { handle, sidecars: [], mimeType: type?.mime },
    ]),
    Effect.orElseSucceed((): FileItem[] => []),
  );

/** The files of a folder, grouped by name. A file that is gone is left out. */
export const scanDirectory = (
  directory: FileSystemDirectoryHandle,
): Effect.Effect<readonly FileItem[], FolderUnreadable> =>
  Stream.fromAsyncIterable(
    directory.values(),
    (cause) => new FolderUnreadable({ cause }),
  ).pipe(
    Stream.filter((handle) => handle.kind === "file"),
    Stream.mapEffect(identify, { concurrency: Concurrency }),
    Stream.runCollect,
    Effect.map((items) => group(items.flat())),
  );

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

/** Ask the user for a folder. Run it in the click, or the browser refuses. */
export const pickDirectory = Effect.gen(function* () {
  if (typeof window === "undefined" || !("showDirectoryPicker" in window)) {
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
