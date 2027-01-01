import type { ReadBytes } from "../embedded-jpeg";
import type { SensorProblem } from "../sensor/sensor";
import { Effect } from "effect";
import { CfaHeaderLength, CfaHeaderOffset, CfaLength, CfaOffset } from "./raf";
import { CompressedHeaderLength, readCompressedHeader } from "./raf-compressed";
import { plainLengthOf, readBlock, readLayout } from "./raf-sensor";

/** Up to the last offset in the header of a RAF. */
const HeaderLength = CfaLength + 4;
/**
 * Has the small TIFF file in front of the pixels, and what is looked up in the
 * header. Files say how long these are, and damaged ones say anything.
 */
const BlockLength = 1 << 16;

/** A `RangeError` means that more than what was read would have to be known. */
function known<A>(read: () => A): A | null {
  try {
    return read();
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

/** What a few small reads can tell to be wrong with the sensor data of a RAF. */
export const checkRaf = Effect.fnUntraced(function* <E>(
  read: ReadBytes<E>,
  fileLength: number,
): Effect.fn.Return<SensorProblem | null, E> {
  const main = yield* read({ start: 0, end: HeaderLength });
  if (main.byteLength < HeaderLength) return "malformed";
  const [headerAt, headerLength, cfaAt, cfaLength] = [
    ...[main.getUint32(CfaHeaderOffset), main.getUint32(CfaHeaderLength)],
    ...[main.getUint32(CfaOffset), main.getUint32(CfaLength)],
  ] as const;
  const isThere = (start: number, length: number) =>
    start > 0 && length > 0 && start + length <= fileLength;
  if (!isThere(headerAt, headerLength) || !isThere(cfaAt, cfaLength)) {
    return "malformed";
  }
  const startOf = (start: number, length: number) =>
    read({ start, end: start + Math.min(length, BlockLength) });
  const header = yield* startOf(headerAt, headerLength);
  const cfa = yield* startOf(cfaAt, cfaLength);
  const found = known(() => ({
    block: readBlock(cfa, header, cfaLength),
    isStraight: readLayout(header) !== null,
  }));
  if (!found) return null;
  // The rest of the header may say what the start of it doesn't.
  if (!found.block) return headerLength > BlockLength ? null : "malformed";
  if (!found.isStraight) return "diagonal";
  const { block } = found;
  const { offset } = block;
  const length = plainLengthOf(block);
  if (length !== null) return offset + length > cfaLength ? "malformed" : null;
  const start = cfaAt + offset;
  const end = start + CompressedHeaderLength;
  if (end > fileLength) return "malformed";
  const compressed = readCompressedHeader(yield* read({ start, end }));
  if (!compressed) return "compressed";
  const isSameSize =
    compressed.width === block.width && compressed.height === block.height;
  return isSameSize ? null : "malformed";
});
