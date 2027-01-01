import type { Container, Held, NewNotes } from "./container";
import { Result } from "effect";
import { NotesDamaged } from "../../errors";
import { damaged } from "./container";
import { heif } from "./heif";
import { png } from "./png";
import { tiff } from "./tiff";
import { webp } from "./webp";

/** Formats other than JPEG that keep notes next to the picture. */
const Containers: Readonly<Record<string, Container>> = {
  "image/png": png,
  "image/webp": webp,
  "image/tiff": tiff,
  ...{ "image/heic": heif, "image/heif": heif, "image/avif": heif },
};

export const containerOf = (
  mimeType: string | undefined,
): Container | undefined =>
  mimeType !== undefined && Object.hasOwn(Containers, mimeType)
    ? Containers[mimeType]
    : undefined;

/** What is cut short ends in an error of the browser. */
const trying = <A>(work: () => A): Result.Result<A, NotesDamaged> =>
  Result.try({
    try: work,
    catch: (cause) =>
      cause instanceof NotesDamaged ? cause : damaged(String(cause)),
  });

export const readHeld = (
  { read }: Container,
  file: Uint8Array,
): Result.Result<Held, NotesDamaged> => trying(() => read(file));

export const putHeld = (
  { put }: Container,
  file: Uint8Array,
  notes: NewNotes,
): Result.Result<Uint8Array<ArrayBuffer>, NotesDamaged> =>
  trying(() => put(file, notes));
