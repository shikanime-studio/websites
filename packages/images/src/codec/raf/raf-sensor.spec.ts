import type { RafFixture } from "./raf-fixture";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cameraToSrgb } from "./camera-color";
import { RafDataView } from "./raf";
import { buildRaf, XTrans } from "./raf-fixture";
import { Cfa, readSensor, unpackPixels } from "./raf-sensor";

const read = (bytes: Uint8Array<ArrayBuffer>) =>
  readSensor(new RafDataView(bytes.buffer, bytes.byteOffset));

/** What a camera writes about a lens, in ten thousandths. */
const SomeLens: RafFixture["lens"] = [
  [0xf00b, [4_000_000, 5000, 10_000, -10_000, -50_000]],
  [0xf00f, [4_000_000, 5000, 10_000, 4, 8, -3, 0, 4_000_000]],
  [0xf010, [4_000_000, 5000, 10_000, 900_000, 600_000]],
];

const Bits = [12, 14, 16] as const;

/** The 2 by 2 cells cameras use, and the pattern each stands for. */
const { red: R, green: G, blue: B } = Cfa;
const layouts = [
  { layout: [10, 11, 9, 8], cell: [R, G, G, B] },
  { layout: [8, 9, 11, 10], cell: [B, G, G, R] },
] as const;
const repeat = (cell: readonly number[]) =>
  Array.from({ length: 36 }, (_, i) => {
    const [x, y] = [i % 6, Math.floor(i / 6)];
    return cell[(y % 2) * 2 + (x % 2)]!;
  });

const pattern = fc.oneof(
  fc.constant({ fixture: { pattern: XTrans }, expected: XTrans }),
  fc.constantFrom(...layouts).map(({ layout, cell }) => ({
    fixture: { layout },
    expected: repeat(cell),
  })),
);

/** What a camera could write: any size, depth, packing, pattern and preview. */
const camera = fc
  .record({
    // In a smaller sensor, padding can hide that pixels are packed.
    width: fc.integer({ min: 4, max: 8 }).map((n) => n * 2),
    height: fc.integer({ min: 3, max: 16 }),
    bits: fc.constantFrom(...Bits),
    packed: fc.constantFrom("high", "low", undefined),
    pattern,
    black: fc.nat(1024),
    whiteBalance: fc.tuple(
      fc.integer({ min: 100, max: 900 }),
      fc.integer({ min: 100, max: 900 }),
      fc.integer({ min: 100, max: 900 }),
    ),
    lens: fc.constantFrom(undefined, SomeLens),
    model: fc.constantFrom("X-T2", "X-A5", "GFX 100", "X-Unknown"),
    jpeg: fc.uint8Array({ maxLength: 9 }),
  })
  .chain(({ pattern: { fixture, expected }, packed, ...rest }) =>
    fc.record({
      expected: fc.constant(expected),
      fixture: fc.record({
        ...Object.fromEntries(
          Object.entries({
            ...rest,
            ...fixture,
            // At 16 bits there is nothing to pack.
            ...(packed && rest.bits < 16 && { packed }),
          }).map(([key, value]) => [key, fc.constant(value)]),
        ),
        data: fc.uint16Array({
          minLength: rest.width * rest.height,
          maxLength: rest.width * rest.height,
          max: 2 ** rest.bits - 1,
        }),
        crop: fc
          .tuple(fc.nat(rest.width - 1), fc.nat(rest.height - 1))
          .chain(([x, y]) =>
            fc.record({
              x: fc.constant(x),
              y: fc.constant(y),
              width: fc.integer({ min: 1, max: rest.width - x }),
              height: fc.integer({ min: 1, max: rest.height - y }),
            }),
          ),
      }) as unknown as fc.Arbitrary<
        RafFixture & { model: string; bits: number }
      >,
    }),
  );

describe("readSensor", () => {
  it("reads what a camera wrote", async () => {
    await fc.assert(
      fc.property(camera, fc.nat(1), ({ fixture, expected }, lead) => {
        const written = buildRaf(fixture);
        // Pixels may start on an odd byte, which a typed array cannot.
        const bytes = new Uint8Array(lead + written.length);
        bytes.set(written, lead);
        const [green, red, blue] = fixture.whiteBalance;
        expect(read(bytes.subarray(lead))).toEqual(
          Result.succeed({
            width: fixture.width,
            height: fixture.height,
            crop: fixture.crop,
            data: fixture.data,
            pattern: expected,
            black: fixture.black,
            white: 2 ** fixture.bits - 1,
            whiteBalance: [red / green, 1, blue / green],
            colorMatrix: cameraToSrgb(fixture.model),
            lens: fixture.lens && {
              distortion: [
                [0, 0],
                [0.5, -0.01],
                [1, -0.05],
              ],
              red: [
                [0.5, 0.0004],
                [1, 0.0008],
              ],
              blue: [
                [0.5, -0.0003],
                [1, 0],
              ],
              light: [
                [0, 1],
                [0.5, 0.9],
                [1, 0.6],
              ],
            },
          }),
        );
      }),
    );
  });

  it("tells compressed data from pixels, instead of drawing noise", async () => {
    await fc.assert(
      fc.property(camera, fc.nat(), ({ fixture }, n) => {
        const { packed: _, ...rest } = fixture;
        const whole = fixture.data.length;
        // Less than the least that packed pixels would take.
        const size = n % Math.ceil((whole * fixture.bits) / 16);
        const data = fixture.data.slice(0, size);
        expect(Result.isFailure(read(buildRaf({ ...rest, data })))).toBe(true);
      }),
    );
  });

  it("knows a sensor whose pixels sit on diagonals", async () => {
    await fc.assert(
      fc.property(camera, ({ fixture }) => {
        const superCcd = { ...fixture, layout: [1, 2, 1, 0] as const };
        expect(read(buildRaf(superCcd))).toEqual(Result.fail("diagonal"));
      }),
    );
  });

  it("answers, and does not throw, whatever the damage", async () => {
    const damage = fc.array(fc.tuple(fc.nat(), fc.nat(0xff)), { maxLength: 8 });
    await fc.assert(
      fc.property(camera, damage, fc.nat(), ({ fixture }, changes, cut) => {
        const bytes = buildRaf(fixture);
        for (const [at, value] of changes) bytes[at % bytes.length] = value;
        expect(() => read(bytes)).not.toThrow();
        // Shorter than its own header, a file is not opened as a RAF at all.
        const size = 108 + (cut % (bytes.length - 107));
        expect(() => read(bytes.slice(0, size))).not.toThrow();
      }),
      { numRuns: 500 },
    );
  });
});

describe("unpackPixels", () => {
  it("reads bits in the order each generation of cameras wrote them", () => {
    const bytes = (...values: number[]) =>
      new DataView(new Uint8Array(values).buffer);
    // The first bytes of an X-Pro1 and of an X-A5, with LibRaw's reading.
    expect([
      ...unpackPixels(bytes(67, 53, 84, 119, 178, 83, 53, 149), 5, 12, false),
    ]).toEqual([1347, 1347, 631, 1339, 1333]);
    expect([
      ...unpackPixels(bytes(51, 101, 221, 49, 49, 65, 86, 29), 4, 14, true),
    ]).toEqual([3191, 5715, 3189, 5697]);
  });
});
