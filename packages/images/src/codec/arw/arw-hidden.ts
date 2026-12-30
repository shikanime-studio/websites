import type { Tags } from "../tiff-directory";
import type { ArwDataView } from "./arw";
import { readDirectory } from "../tiff-directory";
import { ArwTag, isLittle } from "./arw";

/**
 * Cameras write some numbers of the sensor so that they look like noise. The
 * same noise takes it off again. It comes from a key that is in the file too.
 */

const PadLength = 128;
const KeyFactor = 48828125;

/** The noise: each number follows from those 127 and 63 before it. */
function* noiseFrom(key: number): Generator<number, never> {
  const pad = new Uint32Array(PadLength);
  let last = key;
  for (let i = 0; i < 4; i++) {
    last = (Math.imul(last, KeyFactor) + 1) >>> 0;
    pad[i] = last;
  }
  pad[3] = (pad[3]! << 1) | ((pad[0]! ^ pad[2]!) >>> 31);
  for (let i = 4; i < PadLength - 1; i++) {
    pad[i] =
      ((pad[i - 4]! ^ pad[i - 2]!) << 1) | ((pad[i - 3]! ^ pad[i - 1]!) >>> 31);
  }
  for (let i = PadLength - 1; ; i++) {
    const next =
      pad[(i + 1) % PadLength]! ^ pad[(i + 1 + PadLength / 2) % PadLength]!;
    pad[i % PadLength] = next;
    yield next >>> 0;
  }
}

/** Put the noise on, or take it off. Bytes after the last four stay. */
export function withNoise(
  bytes: Uint8Array,
  key: number,
): Uint8Array<ArrayBuffer> {
  const changed = new Uint8Array(bytes);
  const view = new DataView(changed.buffer);
  const noise = noiseFrom(key);
  for (let at = 0; at + 4 <= changed.length; at += 4) {
    view.setUint32(at, view.getUint32(at) ^ noise.next().value);
  }
  return changed;
}

const Nothing: Tags = new Map();
/** Longer than any camera writes it. */
const LongestHidden = 1 << 22;

/** The hidden numbers, or none for a camera that does not hide them. */
export function readHiddenTags(
  view: ArwDataView<ArrayBuffer>,
  main: Tags,
): Tags {
  const little = isLittle(view);
  // Four bytes, which are where a directory is.
  const [a, b, c, d] = main.get(ArwTag.private) ?? [];
  if (a === undefined || b === undefined || c === undefined) return Nothing;
  const address = new DataView(Uint8Array.of(a, b, c, d ?? 0).buffer);
  const { tags } = readDirectory(view, address.getUint32(0, little), {
    isLittle: little,
  });
  const [offset] = tags.get(ArwTag.hiddenOffset) ?? [];
  const [length] = tags.get(ArwTag.hiddenLength) ?? [];
  const [key] = tags.get(ArwTag.hiddenKey) ?? [];
  if (!offset || !length || key === undefined) return Nothing;
  if (length > LongestHidden || offset + length > view.byteLength) {
    return Nothing;
  }
  const hidden = new Uint8Array(view.buffer, view.byteOffset + offset, length);
  const shown = new DataView(withNoise(hidden, key).buffer);
  return readDirectory(shown, 0, { isLittle: little, origin: offset }).tags;
}
