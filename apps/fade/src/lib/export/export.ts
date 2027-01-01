import type { ExportFormat, ExportOptions } from "@shikanime-studio/images";
import { Download } from "@shikanime-studio/std/browser";
import { Effect, Schema } from "effect";
import { PickCancelled } from "../photos/fs";
import { exporterOf } from "./exporters";
import { fileNameOf, UsualPattern } from "./file-name";

const Extension = /\.[^.]*$/;

/** Which one of several it is, and what they are to be called. */
export interface Named {
  readonly pattern: string;
  readonly number: number;
  readonly of: number;
}

const Alone: Named = { pattern: UsualPattern, number: 1, of: 1 };

/** The name of the photo or by a pattern, with the extension it becomes. */
export const exportName = (
  photo: string,
  type: ExportFormat,
  { pattern, ...place }: Named = Alone,
): string => {
  const name = photo.replace(Extension, "") || "photo";
  const file = fileNameOf(pattern, { ...place, name, day: new Date() });
  return `${file}.${exporterOf(type).extension}`;
};

/** The file could not be written: the disk is full, or access was refused. */
export class ExportFailed extends Schema.TaggedError<ExportFailed>()(
  "ExportFailed",
  { cause: Schema.Defect() },
) {}

/** Somewhere to put a file. */
export interface Destination {
  readonly write: (file: Blob) => Effect.Effect<void, ExportFailed>;
  /** Leave nothing behind when there is no file after all. */
  readonly abandon: Effect.Effect<void>;
}

declare global {
  interface FileSystemHandle {
    /** Chromium's own, which TypeScript does not know. */
    readonly remove?: () => Promise<void>;
  }
}

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new ExportFailed({ cause }),
  });

/** What was exported, by its name, for as long as Fade is open. */
const exported = new Map<string, FileSystemFileHandle[]>();

/** Whether a file is an export, and not a photo that another program saved. */
export const isExport = (
  folder: Pick<FileSystemDirectoryHandle, "getFileHandle">,
  name: string,
): Effect.Effect<boolean> =>
  Effect.tryPromise(async () => {
    const some = exported.get(name);
    if (!some) return false;
    const file = await folder.getFileHandle(name);
    const same = await Promise.all(some.map((one) => one.isSameEntry(file)));
    return same.includes(true);
  }).pipe(Effect.orElseSucceed(() => false));

const picked = (handle: FileSystemFileHandle): Destination => ({
  write: (file) =>
    attempt(async () => {
      exported.set(handle.name, [...(exported.get(handle.name) ?? []), handle]);
      // The file is replaced once this closes, and not before.
      const writable = await handle.createWritable();
      await writable.write(file);
      await writable.close();
    }),
  // The picker makes an empty file, but it may also have picked one of theirs.
  abandon: Effect.ignore(
    attempt(async () => {
      if ((await handle.getFile()).size > 0) return;
      await handle.remove?.();
    }),
    { log: true },
  ),
});

export const saveText = (name: string, text: string): void =>
  Effect.runSync(Download.save(new Blob([text], { type: "text/plain" }), name));

const download = (name: string): Destination => ({
  write: (file) => Download.save(file, name),
  abandon: Effect.void,
});

/** Whether this browser asks where a file goes, instead of downloading it. */
export const canChooseDestination = (): boolean =>
  typeof window !== "undefined" && "showSaveFilePicker" in window;

/**
 * Ask where the file goes; without a picker, it is downloaded. Run it in the
 * click, or the browser refuses to ask.
 */
export const chooseDestination = (
  name: string,
  type: ExportFormat,
): Effect.Effect<Destination, PickCancelled | ExportFailed> => {
  if (!canChooseDestination()) {
    return Effect.succeed(download(name));
  }
  const types: FilePickerAcceptType[] = [
    { accept: { [type]: [`.${exporterOf(type).extension}`] } },
  ];
  return Effect.tryPromise({
    try: () => window.showSaveFilePicker({ suggestedName: name, types }),
    catch: (cause) =>
      cause instanceof DOMException && cause.name === "AbortError"
        ? new PickCancelled()
        : new ExportFailed({ cause }),
  }).pipe(Effect.map(picked));
};

/** A name that no file of the folder has, so that none is replaced. */
export async function freeFileName(
  folder: Pick<FileSystemDirectoryHandle, "getFileHandle">,
  name: string,
): Promise<string> {
  const dot = name.lastIndexOf(".");
  for (let number = 1; ; number++) {
    const free =
      number === 1 ? name : `${name.slice(0, dot)} ${number}${name.slice(dot)}`;
    try {
      await folder.getFileHandle(free);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "NotFoundError") {
        return free;
      }
      // A folder can have that name as well.
      if (
        !(cause instanceof DOMException && cause.name === "TypeMismatchError")
      ) {
        throw cause;
      }
    }
  }
}

/**
 * Ask once for a folder that several files go to. Without a picker, each is
 * downloaded. Run it in the click, or the browser refuses to ask.
 */
export const chooseFolder: Effect.Effect<
  typeof chooseDestination,
  PickCancelled | ExportFailed
> = Effect.suspend(() => {
  if (!("showDirectoryPicker" in window)) {
    return Effect.succeed<typeof chooseDestination>((name) =>
      Effect.succeed(download(name)),
    );
  }
  return Effect.tryPromise({
    try: () => window.showDirectoryPicker({ mode: "readwrite" }),
    catch: (cause) =>
      cause instanceof DOMException && cause.name === "AbortError"
        ? new PickCancelled()
        : new ExportFailed({ cause }),
  }).pipe(
    Effect.map(
      (folder): typeof chooseDestination =>
        (name) =>
          attempt(async () => {
            const free = await freeFileName(folder, name);
            return picked(await folder.getFileHandle(free, { create: true }));
          }),
    ),
  );
});

/** Draw a photo and write it where the user says, which is asked first. */
export const exportPhoto = <E, R = never>(
  name: string,
  options: ExportOptions,
  draw: (options: ExportOptions) => Effect.Effect<Blob, E, R>,
  choose = chooseDestination,
  named?: Named,
): Effect.Effect<string, E | PickCancelled | ExportFailed, R> =>
  Effect.gen(function* () {
    const file = exportName(name, options.type, named);
    const { write, abandon } = yield* choose(file, options.type);
    yield* draw(options).pipe(
      Effect.flatMap(write),
      Effect.onError(() => abandon),
    );
    return file;
  });
