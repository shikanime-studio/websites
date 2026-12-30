import type { UnreadablePhoto } from "../errors";
import { Effect, Result } from "effect";
import { decodeXmp, readXmp } from "../codec/marks/xmp";
import { readBytes } from "../codec/source";
import { readDirectory } from "../codec/tiff-directory";
import { StepsDamaged, StepsMissing } from "../errors";
import { StepsNamespace, StepsProperty } from "./steps-packet";

/**
 * Finds the steps in a TIFF, which anyone may have made or changed. It opens
 * only the first directory and the packet, however large the file is, and
 * follows no chain, so that none can go around in circles.
 */

const [Big, Little] = [0x4d4d, 0x4949] as const;
const [Version, HeaderLength, EntryLength] = [42, 8, 12] as const;
const XmpTag = 700;
/** Bytes, as the XMP standard says, or bytes of no kind. */
const PacketTypes: ReadonlySet<number> = new Set([1, 7]);
/** The steps of a photo with much healing take a few megabytes. */
const Longest = 32 * 1024 * 1024;

const damaged = (reason: string) => new StepsDamaged({ reason });

/** These bytes, all of which must be in the file. */
const bytesAt = Effect.fnUntraced(function* (
  file: Blob,
  start: number,
  length: number,
) {
  if (start + length > file.size) {
    return yield* damaged("It points past its end");
  }
  return new DataView(yield* readBytes(file.slice(start, start + length)));
});

/** The steps in a file as the JSON that they are kept as. */
export const readSteps: (
  file: Blob,
) => Effect.Effect<string, UnreadablePhoto | StepsMissing | StepsDamaged> =
  Effect.fnUntraced(function* (file: Blob) {
    if (file.size < HeaderLength) return yield* new StepsMissing();
    const header = yield* bytesAt(file, 0, HeaderLength);
    const order = header.getUint16(0);
    const isLittle = order === Little;
    const isTiff =
      (isLittle || order === Big) && header.getUint16(2, isLittle) === Version;
    if (!isTiff) return yield* new StepsMissing();

    const start = header.getUint32(4, isLittle);
    if (start < HeaderLength) return yield* damaged("It starts in its header");
    const count = (yield* bytesAt(file, start, 2)).getUint16(0, isLittle);
    const directory = yield* bytesAt(file, start, 2 + count * EntryLength);
    // Only where the packet is counts here, and no list of numbers.
    const options = { isLittle, longest: 0 };
    const entry = readDirectory(directory, 0, options).entries.get(XmpTag);
    if (!entry) return yield* new StepsMissing();
    if (!PacketTypes.has(entry.type)) return yield* damaged("It is no packet");
    if (entry.count > Longest) return yield* damaged("The packet is too long");
    const at = entry.count <= 4 ? start + entry.valueAt : entry.valueAt;
    const packet = yield* bytesAt(file, at, entry.count);

    const values = yield* Effect.fromResult(
      Result.flatMap(decodeXmp(new Uint8Array(packet.buffer)), readXmp),
    ).pipe(Effect.mapError(({ reason }) => damaged(reason)));
    const steps = values.get(`${StepsNamespace}${StepsProperty}`);
    return steps === undefined ? yield* new StepsMissing() : steps;
  });
