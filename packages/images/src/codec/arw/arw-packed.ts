/**
 * Reads the pixels that Sony cameras compress by default. Sixteen of them, of
 * one color, take sixteen bytes: the highest and the lowest with 11 bits, where
 * those are, and the others as steps above the lowest with 7 bits.
 */

export const BlockPixels = 16;
const BlockLength = 16;
/** The highest of 11 bits. */
const Highest = 0x7ff;
const StepBits = 7;
const FirstStep = 30;

/** Values of 11 bits to those of 14 that they stand for. */
export type ToneCurve = Uint16Array;

/** How many values the camera's curve goes from; those here are half as many. */
const CurveEnd = 4095;

/**
 * The curve is steeper from each of its corners on: at first a step is one, then
 * two, then four. The camera writes the corners down.
 */
export function toneCurveOf(corners: readonly number[]): ToneCurve {
  const ends = [...corners.map((corner) => (corner >> 2) & CurveEnd), CurveEnd];
  const curve = new Uint16Array(Highest + 1);
  let value = 0;
  let part = 0;
  for (let i = 1; i <= Highest * 2; i++) {
    while (i > ends[part]! && part < ends.length - 1) part += 1;
    value += 1 << part;
    if (i % 2 === 0) curve[i / 2] = value;
  }
  return curve;
}

/** How far apart steps are, so that 7 bits reach from the lowest to the highest. */
export function shiftOf(range: number): number {
  let shift = 0;
  while (shift < 4 && 0x80 << shift <= range) shift += 1;
  return shift;
}

/**
 * The two colors of a row take turns, sixteen pixels of each. Throws a
 * `RangeError` when the highest of a block is below its lowest.
 */
export function readPackedPixels(
  data: DataView,
  width: number,
  height: number,
  curve: ToneCurve,
): Uint16Array<ArrayBuffer> {
  const pixels = new Uint16Array(width * height);
  const blocks = Math.floor(width / BlockPixels);
  for (let row = 0; row < height; row++) {
    for (let block = 0; block < blocks; block++) {
      const from = row * width + block * BlockLength;
      const to = row * width + (block >> 1) * 2 * BlockPixels + (block % 2);
      const head = data.getUint32(from, true);
      const high = head & Highest;
      const low = (head >>> 11) & Highest;
      const highAt = (head >>> 22) & 15;
      const lowAt = (head >>> 26) & 15;
      if (high < low) throw new RangeError("A block is damaged");
      const shift = shiftOf(high - low);
      let bit = FirstStep;
      for (let i = 0; i < BlockPixels; i++) {
        let value = i === highAt ? high : low;
        if (i !== highAt && i !== lowAt) {
          // The last step ends in the last byte, which has none after it.
          const at = Math.min(from + (bit >> 3), from + BlockLength - 2);
          const word = data.getUint16(at, true) >> (bit - (at - from) * 8);
          value = Math.min(low + ((word & 0x7f) << shift), Highest);
          bit += StepBits;
        }
        pixels[to + i * 2] = curve[value]!;
      }
    }
  }
  return pixels;
}
