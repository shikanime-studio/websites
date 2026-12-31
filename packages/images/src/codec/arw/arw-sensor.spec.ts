import type { ArwFixture } from "../../testings/arw";
import { Result } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildArw } from "../../testings/arw";
import { patternOf } from "../sensor/sensor";
import { ArwDataView, ArwTag } from "./arw";
import { arwToSrgb } from "./arw-color";
import { toneCurveOf } from "./arw-packed";
import { readArwSensor } from "./arw-sensor";

const read = (bytes: Uint8Array<ArrayBuffer>) =>
  readArwSensor(new ArwDataView(bytes.buffer, bytes.byteOffset));

/** How many bits the numbers in the file have. */
const Depth = { uncompressed: 14, short: 12, compressed: 11, lossless: 14 };
const corners = [8000, 10400, 12900, 14100] as const;
const gain = fc.integer({ min: 300, max: 8000 });

/** What a camera could write, in every way that it can store pixels. */
const camera = fc
  .record({
    width: fc.constantFrom(32, 64),
    height: fc.integer({ min: 1, max: 10 }).map((n) => n * 2),
    storage: fc.constantFrom(
      ...(["uncompressed", "short", "compressed", "lossless"] as const),
    ),
    model: fc.constantFrom("ILCE-7M4", "NEX-7", "ILCE-99"),
    black: fc.integer({ min: 0, max: 1500 }).map((n) => n * 4),
    whiteBalance: fc
      .tuple(gain, gain)
      .map(([red, blue]) => [red, 1024, 1024, blue] as const),
    hiddenKey: fc.option(fc.nat(0x7fffffff), { nil: undefined }),
    seed: fc.nat(),
  })
  .chain(({ seed, ...rest }) => {
    const { width, height, storage } = rest;
    let state = seed;
    const data = Uint16Array.from({ length: width * height }, () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      // Steps of one within a block, so that none is rounded.
      const range = storage === "compressed" ? 128 : 2 ** Depth[storage];
      return (state >>> 8) % range;
    });
    return fc
      .tuple(fc.nat(width - 1), fc.nat(height - 1))
      .chain(([x, y]) =>
        fc.record({
          x: fc.constant(x),
          y: fc.constant(y),
          width: fc.integer({ min: 1, max: width - x }),
          height: fc.integer({ min: 1, max: height - y }),
        }),
      )
      .map((crop) => ({ ...rest, crop, curve: corners, data }));
  }) satisfies fc.Arbitrary<ArwFixture>;

const damaged = Result.fail("malformed");

describe("readArwSensor", () => {
  it("reads what a camera wrote, however it is stored", async () => {
    await fc.assert(
      fc.property(camera, fc.nat(1), (fixture, lead) => {
        const written = buildArw(fixture);
        // Pixels may start on an odd byte, which a typed array cannot.
        const bytes = new Uint8Array(lead + written.length);
        bytes.set(written, lead);
        const { storage, width, height, crop, model } = fixture;
        const curve = toneCurveOf(corners);
        const unit = storage === "short" ? 4 : 1;
        const [red, green, , blue] = fixture.whiteBalance;
        expect(read(bytes.subarray(lead))).toEqual(
          Result.succeed({
            ...{ width, height, crop },
            data:
              storage === "compressed"
                ? fixture.data.map((value) => curve[value]!)
                : fixture.data,
            pattern: patternOf([0, 1, 1, 2]),
            black: fixture.black / unit,
            white: 15360 / unit,
            whiteBalance: [red / green, 1, blue / green],
            colorMatrix: arwToSrgb(model),
            isLensDamaged: false,
          }),
        );
      }),
    );
  });

  it("knows the photo's place on sensors of cameras that do not say", () => {
    const [width, height] = [3880, 2608];
    const data = new Uint16Array(width * height);
    const bytes = buildArw({ width, height, data, storage: "uncompressed" });
    expect(Result.getOrThrow(read(bytes)).crop).toEqual({
      ...{ x: 4, y: 8, width: 3872, height: 2592 },
    });
  });

  it("refuses levels that would give a wrong picture", async () => {
    const wrong = fc.constantFrom<Partial<ArwFixture>>(
      { black: 9000 },
      { whiteBalance: [0, 0, 0, 0] },
      { whiteBalance: [32000, 100, 100, 1024] },
      { whiteBalance: [2048, 1024, 1024, 12] },
    );
    await fc.assert(
      fc.property(camera, wrong, (fixture, change) => {
        expect(read(buildArw({ ...fixture, ...change }))).toEqual(damaged);
      }),
    );
  });

  it("refuses pixels that are cut off anywhere", async () => {
    await fc.assert(
      fc.property(camera, fc.nat(), (fixture, n) => {
        const bytes = buildArw(fixture);
        // What is stored may be followed by up to three bytes of nothing.
        const cut = bytes.length - 4 - (n % 60);
        expect(Result.isFailure(read(bytes.slice(0, cut)))).toBe(true);
      }),
    );
  });

  it("keeps the photo when only the lens is damaged", async () => {
    await fc.assert(
      fc.property(camera, (fixture) => {
        const lens = [[ArwTag.light, [2, 32_767, 32_767]]] as const;
        const sensor = Result.getOrThrow(read(buildArw({ ...fixture, lens })));
        expect(sensor).toMatchObject({ isLensDamaged: true });
        expect(sensor.lens).toBeUndefined();
      }),
    );
  });

  it("answers, and does not throw, whatever the damage", async () => {
    const damage = fc.array(fc.tuple(fc.nat(), fc.nat(0xff)), { maxLength: 8 });
    await fc.assert(
      fc.property(camera, damage, fc.nat(), (fixture, changes, cut) => {
        const bytes = buildArw(fixture);
        // Most of it in front, where one byte leads astray.
        changes.forEach(([at, value], i) => {
          bytes[at % (i % 4 === 0 ? bytes.length : 700)] = value;
        });
        expect(() => read(bytes)).not.toThrow();
        const size = 8 + (cut % (bytes.length - 7));
        expect(() => read(bytes.slice(0, size))).not.toThrow();
      }),
      { numRuns: 1000 },
    );
  });
});
