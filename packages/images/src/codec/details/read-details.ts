import type { UnreadablePhoto, XmpDamaged } from "../../errors";
import type { NotesLimits } from "../../usual";
import type { Container, Held } from "../containers/container";
import type { Outcome } from "../marks/write-notes";
import type { ImageSource } from "../source";
import type { SaidDetails } from "./details";
import { Effect, Result } from "effect";
import { usualNotes } from "../../usual";
import { containerOf, readHeld } from "../containers/containers";
import { createImageDataView } from "../img";
import { heldIn } from "../marks/jpeg-notes";
import { notesIn } from "../marks/read-marks";
import { xmpOfTiff } from "../marks/tiff-notes";
import { decodeXmp, parseXmp } from "../marks/xmp";
import { readPreview } from "../preview";
import { readBytes } from "../source";
import { detailsInXmp } from "./details";
import { detailsInExif } from "./exif-details";

/** Finds what a file says of its photo. One that is damaged says less. */

/** What a packet says, also that there is none of something. */
export const detailsOfPacket = (
  packet: Uint8Array,
): Result.Result<SaidDetails, XmpDamaged> =>
  decodeXmp(packet).pipe(
    Result.flatMap((xml) => parseXmp(xml)),
    Result.map(({ written }) => detailsInXmp(written)),
  );

const isEmptyList = (value: unknown): boolean =>
  Array.isArray(value) && value.length === 0;

/**
 * Both, in a file that has both. A text is from XMP first, which has room for
 * every letter. The camera and phones write the date and the place in EXIF.
 */
function both(inXmp: SaidDetails, inExif: SaidDetails): SaidDetails {
  // Next to what EXIF says, an empty field is one that nobody filled in.
  const filled: SaidDetails = Object.fromEntries(
    Object.entries(inXmp).filter(
      ([, value]) => value !== null && value !== "" && !isEmptyList(value),
    ),
  );
  const { takenAt, place } = inExif;
  return {
    ...{ ...inExif, ...filled },
    ...(takenAt && { takenAt }),
    ...(place && { place }),
  };
}

/** What the notes of a JPEG say. Damaged ones are not for anyone to change. */
export const detailsOfNotes = ({ xmp, exif }: Held): Outcome<SaidDetails> =>
  Result.map(xmp ? detailsOfPacket(xmp) : Result.succeed({}), (inXmp) =>
    both(inXmp, exif ? detailsInExif(exif) : {}),
  );

/** What is left of them when their XMP is damaged. */
const detailsLeftOf = (held: Held): SaidDetails =>
  Result.getOrElse(detailsOfNotes(held), () =>
    Result.getOrElse(detailsOfNotes({ ...held, xmp: null }), () => ({})),
  );

const inJpeg = (file: Blob, limits: NotesLimits) =>
  Effect.map(notesIn(file, limits), (notes) => detailsLeftOf(heldIn(notes)));

const Jpegs: ReadonlySet<string | undefined> = new Set([
  "image/jpeg",
  // A camera writes all it knows into the JPEG of its RAW.
  "image/x-fujifilm-raf",
]);
const Tiffs: ReadonlySet<string | undefined> = new Set([
  "image/tiff",
  "image/x-sony-arw",
]);

const inXmpOf = ({ file, mimeType }: ImageSource) =>
  Tiffs.has(mimeType)
    ? Effect.flatMap(xmpOfTiff(file), (packet) =>
        packet
          ? Effect.fromResult(detailsOfPacket(packet))
          : Effect.succeed<SaidDetails>({}),
      )
    : Effect.succeed<SaidDetails>({});

const inOther = Effect.fnUntraced(function* (source: ImageSource) {
  const exif = (yield* createImageDataView(source))?.getExif();
  const inXmp = yield* Effect.orElseSucceed(
    inXmpOf(source),
    (): SaidDetails => ({}),
  );
  if (!exif) return inXmp;
  const { buffer, byteOffset, byteLength } = exif;
  return both(
    inXmp,
    detailsInExif(new Uint8Array(buffer, byteOffset, byteLength)),
  );
});

/**
 * Of a format that keeps its notes behind the picture, which is read whole. One
 * that is cut short may still have some of them.
 */
const inContainer = (container: Container, source: ImageSource) =>
  Effect.flatMap(readBytes(source.file), (bytes) =>
    Result.match(readHeld(container, new Uint8Array(bytes)), {
      onFailure: () => inOther(source),
      onSuccess: (held) => Effect.succeed(detailsLeftOf(held)),
    }),
  );

/** Of a TIFF and a RAW, which can be large, only the start is read. */
const readOther = (source: ImageSource) => {
  const container = Tiffs.has(source.mimeType)
    ? undefined
    : containerOf(source.mimeType);
  return container ? inContainer(container, source) : inOther(source);
};

/** What is said inside of a photo. Nothing where it can't be read. */
export const readDetails = (
  source: ImageSource,
  limits: NotesLimits = usualNotes,
): Effect.Effect<SaidDetails, UnreadablePhoto> =>
  Jpegs.has(source.mimeType)
    ? Effect.flatMap(readPreview(source), (file) => inJpeg(file, limits)).pipe(
        Effect.catchTag("NotesDamaged", () => Effect.succeed({})),
      )
    : readOther(source);
