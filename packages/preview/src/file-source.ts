/* eslint-disable unicorn/throw-new-error -- these declare classes, nothing is thrown */
import type {
  ReadRange,
  UnreadablePhoto,
} from "@shikanime-studio/images/preview";
import { readRafPreview } from "@shikanime-studio/images/preview";
import { Effect, Schema } from "effect";
import { kindOf } from "./media-type";

/** A file on this device, or the address of one on a server. */
export type FileSource = Blob | string;

export interface PreviewFile {
  readonly name: string;
  readonly size: number;
  /** Left out, the name says what it is. */
  readonly type?: string | undefined;
  readonly source: FileSource;
  /** Where the file itself can be saved from, if it is not on this device. */
  readonly downloadUrl?: string;
}

/** The file is gone, or the server did not send it. */
export class FileUnreadable extends Schema.TaggedError<FileUnreadable>()(
  "FileUnreadable",
  { cause: Schema.Defect() },
) {}

/** Reads a part of the file, and asks a server for no more than that. */
export const rangeReader =
  (source: FileSource): ReadRange<FileUnreadable> =>
  ({ start, end }) =>
    typeof source !== "string"
      ? Effect.sync(() => source.slice(start, end))
      : Effect.tryPromise({
          try: async (signal) => {
            const range = `bytes=${String(start)}-${String(end - 1)}`;
            const response = await fetch(source, {
              signal,
              headers: { range },
            });
            // There is nothing at `start`: the file is shorter, or empty.
            if (response.status === 416) return new Blob();
            if (!response.ok) throw new Error(`HTTP ${String(response.status)}`);
            const body = await response.blob();
            // A server may send the whole file instead.
            return response.status === 206 ? body : body.slice(start, end);
          },
          catch: (cause) => new FileUnreadable({ cause }),
        });

/** What the browser can show: the file, or the JPEG inside a RAW one. */
export const readShown = (
  source: FileSource,
  type: string | undefined,
): Effect.Effect<FileSource, FileUnreadable | UnreadablePhoto> => {
  if (kindOf(type) === "raw") return readRafPreview(rangeReader(source));
  if (typeof source === "string" || !type || source.type === type) {
    return Effect.succeed(source);
  }
  return Effect.sync(() => source.slice(0, source.size, type));
};

export interface TextStart {
  readonly text: string;
  /** There is more in the file. */
  readonly isCut: boolean;
}

/** The start of a text, never ending in the middle of a character. */
export const readText = Effect.fnUntraced(function* (
  source: FileSource,
  limit: number,
) {
  // One more byte tells whether there is more.
  const blob = yield* rangeReader(source)({ start: 0, end: limit + 1 });
  const bytes = yield* Effect.tryPromise({
    try: () => blob.arrayBuffer(),
    catch: (cause) => new FileUnreadable({ cause }),
  });
  const isCut = bytes.byteLength > limit;
  const text = new TextDecoder().decode(bytes.slice(0, limit), {
    stream: isCut,
  });
  return { text, isCut } satisfies TextStart;
});
