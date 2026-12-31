/** Builds small RAF files, laid out like those of X-Trans cameras. */

/** The pattern of X-Trans III and later, as `0` red, `1` green, `2` blue. */
export const XTrans = [
  ...[1, 1, 0, 1, 1, 2],
  ...[1, 1, 2, 1, 1, 0],
  ...[2, 0, 1, 0, 2, 1],
  ...[1, 1, 2, 1, 1, 0],
  ...[1, 1, 0, 1, 1, 2],
  ...[0, 2, 1, 2, 0, 1],
];

export interface RafFixture {
  readonly model?: string;
  readonly width: number;
  readonly height: number;
  readonly crop: { x: number; y: number; width: number; height: number };
  readonly data: Uint16Array;
  /** Left out by cameras that are not X-Trans. */
  readonly pattern?: readonly number[];
  readonly black: number;
  /** Green, red, blue. */
  readonly whiteBalance: readonly [number, number, number];
  readonly jpeg?: Uint8Array;
  /** How many bits a pixel has; 14 when left out. */
  readonly bits?: number;
  /** Share bytes between pixels, from the high or the low bit of each word. */
  readonly packed?: "high" | "low";
  /** The pixels as a camera compressed them, in place of `data`. */
  readonly compressed?: Uint8Array;
  /** Which color each pixel of a 2 by 2 cell measures, as cameras store it. */
  readonly layout?: readonly [number, number, number, number];
  /** Numbers about the lens, by tag, in ten thousandths. */
  readonly lens?: ReadonlyArray<readonly [number, readonly number[]]>;
}

/** Write numbers of `bits` bits one after the other, in 32 bit words. */
function pack(
  data: Uint16Array,
  bits: number,
  order: "high" | "low",
): Uint8Array {
  const words = Math.ceil((data.length * bits) / 32);
  const view = new DataView(new ArrayBuffer(words * 4));
  const digits = Array.from(data, (value) => {
    const text = value.toString(2).padStart(bits, "0");
    return order === "high" ? text : [...text].reverse().join("");
  }).join("");
  for (let i = 0; i < words; i++) {
    const word = digits.slice(i * 32, (i + 1) * 32).padEnd(32, "0");
    const text = order === "high" ? word : [...word].reverse().join("");
    view.setUint32(i * 4, Number.parseInt(text, 2), true);
  }
  return new Uint8Array(view.buffer);
}

function spread(data: Uint16Array): Uint8Array {
  const view = new DataView(new ArrayBuffer(data.length * 2));
  data.forEach((value, i) => view.setUint16(i * 2, value, true));
  return new Uint8Array(view.buffer);
}

export function buildRaf(fixture: RafFixture): Uint8Array<ArrayBuffer> {
  const { width, height, crop, jpeg = new Uint8Array() } = fixture;
  const { bits = 14, pattern, layout, packed } = fixture;
  const pixels =
    fixture.compressed ??
    (packed ? pack(fixture.data, bits, packed) : spread(fixture.data));
  const JpegAt = 148;
  const headerAt = (JpegAt + jpeg.length + 3) & ~3;
  const headerLength =
    4 + 8 * 3 + (layout ? 4 + 4 : 0) + (pattern ? 4 + 36 : 0) + (4 + 8);
  const cfaAt = (headerAt + headerLength + 3) & ~3;
  const { lens = [] } = fixture;
  const lensSize = lens.reduce(
    (sum, [, list]) => sum + 12 + list.length * 8,
    0,
  );
  const PixelsAt = 256 + lensSize;
  const bytes = new Uint8Array(cfaAt + PixelsAt + pixels.length);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) =>
    bytes.set(new TextEncoder().encode(value), at);

  text(0, "FUJIFILMCCD-RAW 0201FF129502");
  text(28, fixture.model ?? "X-T2");
  [
    JpegAt,
    jpeg.length,
    headerAt,
    headerLength,
    cfaAt,
    PixelsAt + pixels.length,
  ].forEach((value, i) => view.setUint32(84 + i * 4, value));
  bytes.set(jpeg, JpegAt);

  view.setUint32(headerAt, 4 + Number(!!layout) + Number(!!pattern));
  let at = headerAt + 4;
  const tag = (id: number, length: number) => {
    view.setUint16(at, id);
    view.setUint16(at + 2, length);
    at += 4 + length;
    return at - length;
  };
  const shorts = (id: number, ...values: number[]) => {
    const start = tag(id, values.length * 2);
    values.forEach((value, i) => view.setUint16(start + i * 2, value));
  };
  shorts(0x100, height, width);
  shorts(0x110, crop.y, crop.x);
  shorts(0x111, crop.height, crop.width);
  if (layout) bytes.set(layout, tag(0x130, 4));
  if (pattern) bytes.set([...pattern].reverse(), tag(0x131, 36));
  const [green, red, blue] = fixture.whiteBalance;
  shorts(0x2ff0, green, red, green, blue);

  // The sensor block: a TIFF whose offsets start at itself.
  const tiff = new DataView(bytes.buffer, cfaAt);
  text(cfaAt, "II*\0");
  tiff.setUint32(4, 8, true);
  const LongType = 4;
  const SignedRationalType = 10;
  const directory = (
    start: number,
    entries: Array<[number, number[], number?]>,
  ) => {
    tiff.setUint16(start, entries.length, true);
    let extra = start + 2 + entries.length * 12 + 4;
    entries.forEach(([id, values, type = LongType], i) => {
      const entry = start + 2 + i * 12;
      tiff.setUint16(entry, id, true);
      tiff.setUint16(entry + 2, type, true);
      const pairs = type === SignedRationalType ? 2 : 1;
      tiff.setUint32(entry + 4, values.length / pairs, true);
      let target = entry + 8;
      if (values.length > 1) {
        tiff.setUint32(target, extra, true);
        target = extra;
        extra += values.length * 4;
      }
      values.forEach((value, n) => tiff.setInt32(target + n * 4, value, true));
    });
  };
  directory(8, [[0xf000, [32]]]);
  directory(32, [
    [0xf001, [width]],
    [0xf002, [height]],
    [0xf003, [bits]],
    [0xf006, [packed === "high" ? 1 : 0]],
    [0xf007, [PixelsAt]],
    [0xf008, [pixels.length]],
    [0xf00a, [fixture.black, fixture.black, fixture.black, fixture.black]],
    [0xf00e, [green, red, blue]],
    ...lens.map(([id, numbers]): [number, number[], number] => [
      id,
      numbers.flatMap((number) => [number, 10_000]),
      SignedRationalType,
    ]),
  ]);
  bytes.set(pixels, cfaAt + PixelsAt);
  return bytes;
}
