/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import type { ExportFormat, ExportOptions } from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import { PickCancelled } from "./fs";

export const Extensions: Readonly<Record<ExportFormat, string>> = {
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/png": "png",
};

const Extension = /\.[^.]*$/;

/** The name of the photo, with the extension of what it becomes. */
export const exportName = (name: string, type: ExportFormat): string =>
  `${name.replace(Extension, "") || "photo"}.${Extensions[type]}`;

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

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new ExportFailed({ cause }),
  });

const picked = (handle: FileSystemFileHandle): Destination => ({
  write: (file) =>
    attempt(async () => {
      // The file is replaced once this closes, and not before.
      const writable = await handle.createWritable();
      await writable.write(file);
      await writable.close();
    }),
  // The picker makes an empty file, but it may also have picked one of theirs.
  abandon: Effect.ignore(
    attempt(async () => {
      if ((await handle.getFile()).size > 0) return;
      await (handle as { remove?: () => Promise<void> }).remove?.();
    }),
  ),
});

const download = (name: string): Destination => ({
  write: (file) =>
    Effect.sync(() => {
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = name;
      link.click();
      // The browser reads it after the click.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    }),
  abandon: Effect.void,
});

/**
 * Ask where the file goes; without a picker, it is downloaded. Run it in the
 * click, or the browser refuses to ask.
 */
export const chooseDestination = (
  name: string,
  type: ExportFormat,
): Effect.Effect<Destination, PickCancelled | ExportFailed> => {
  if (!("showSaveFilePicker" in window)) {
    return Effect.succeed(download(name));
  }
  const types: FilePickerAcceptType[] = [
    { accept: { [type]: [`.${Extensions[type]}`] } },
  ];
  return Effect.tryPromise({
    try: () => window.showSaveFilePicker({ suggestedName: name, types }),
    catch: (cause) =>
      cause instanceof DOMException && cause.name === "AbortError"
        ? new PickCancelled()
        : new ExportFailed({ cause }),
  }).pipe(Effect.map(picked));
};

/** Draw a photo and write it where the user says, which is asked first. */
export const exportPhoto = <E>(
  name: string,
  options: ExportOptions,
  draw: (options: ExportOptions) => Effect.Effect<Blob, E>,
  choose = chooseDestination,
): Effect.Effect<string, E | PickCancelled | ExportFailed> =>
  Effect.gen(function* () {
    const file = exportName(name, options.type);
    const { write, abandon } = yield* choose(file, options.type);
    yield* draw(options).pipe(
      Effect.flatMap(write),
      Effect.onError(() => abandon),
    );
    return file;
  });
