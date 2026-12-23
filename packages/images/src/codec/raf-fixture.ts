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
  readonly pattern: readonly number[];
  readonly black: number;
  /** Green, red, blue. */
  readonly whiteBalance: readonly [number, number, number];
  readonly jpeg?: Uint8Array;
}

export function buildRaf(fixture: RafFixture): Uint8Array<ArrayBuffer> {
  const { width, height, crop, data, jpeg = new Uint8Array() } = fixture;
  const JpegAt = 148;
  const headerAt = (JpegAt + jpeg.length + 3) & ~3;
  const headerLength = 4 + 8 * 3 + (4 + 36) + (4 + 8);
  const cfaAt = (headerAt + headerLength + 3) & ~3;
  const PixelsAt = 256;
  const bytes = new Uint8Array(cfaAt + PixelsAt + data.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string) =>
    bytes.set(new TextEncoder().encode(value), at);

  text(0, "FUJIFILMCCD-RAW 0201FF129502");
  text(28, fixture.model ?? "X-T2");
  [JpegAt, jpeg.length, headerAt, headerLength, cfaAt, PixelsAt + data.length * 2]
    .forEach((value, i) => view.setUint32(84 + i * 4, value));
  bytes.set(jpeg, JpegAt);

  view.setUint32(headerAt, 5);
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
  bytes.set([...fixture.pattern].reverse(), tag(0x131, 36));
  const [green, red, blue] = fixture.whiteBalance;
  shorts(0x2ff0, green, red, green, blue);

  // The sensor block: a TIFF whose offsets start at itself.
  const tiff = new DataView(bytes.buffer, cfaAt);
  text(cfaAt, "II*\0");
  tiff.setUint32(4, 8, true);
  const LongType = 4;
  const directory = (start: number, entries: Array<[number, number[]]>) => {
    tiff.setUint16(start, entries.length, true);
    let extra = start + 2 + entries.length * 12 + 4;
    entries.forEach(([id, values], i) => {
      const entry = start + 2 + i * 12;
      tiff.setUint16(entry, id, true);
      tiff.setUint16(entry + 2, LongType, true);
      tiff.setUint32(entry + 4, values.length, true);
      let target = entry + 8;
      if (values.length > 1) {
        tiff.setUint32(target, extra, true);
        target = extra;
        extra += values.length * 4;
      }
      values.forEach((value, n) => tiff.setUint32(target + n * 4, value, true));
    });
  };
  directory(8, [[0xf000, [32]]]);
  directory(32, [
    [0xf001, [width]],
    [0xf002, [height]],
    [0xf003, [14]],
    [0xf007, [PixelsAt]],
    [0xf008, [data.length * 2]],
    [0xf00a, [fixture.black, fixture.black, fixture.black, fixture.black]],
    [0xf00e, [green, red, blue]],
  ]);
  data.forEach((value, i) => tiff.setUint16(PixelsAt + i * 2, value, true));
  return bytes;
}
