import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildLosslessJpeg } from "../../testings/lossless-jpeg";
import { readLosslessJpeg } from "./lossless-jpeg";

/** All bits of a value are used, so that every difference can come up. */
const picture = fc
  .record({
    width: fc.integer({ min: 1, max: 12 }),
    height: fc.integer({ min: 1, max: 12 }),
    components: fc.integer({ min: 1, max: 4 }),
    bits: fc.integer({ min: 8, max: 16 }),
  })
  .chain(({ width, height, components, bits }) => {
    const length = width * height * components;
    return fc
      .uint16Array({ minLength: length, maxLength: length, max: 2 ** bits - 1 })
      .map((values) => ({ bits, jpeg: { width, height, components, values } }));
  });

describe("readLosslessJpeg", () => {
  it("gives back every value", async () => {
    await fc.assert(
      fc.property(picture, ({ jpeg, bits }) => {
        expect(readLosslessJpeg(buildLosslessJpeg(jpeg, bits))).toEqual(jpeg);
      }),
    );
  });

  it("refuses other kinds of JPEG", async () => {
    const segmentAt = (bytes: Uint8Array, marker: number) =>
      bytes.findIndex((byte, i) => byte === 0xff && bytes[i + 1] === marker);
    await fc.assert(
      fc.property(picture, ({ jpeg, bits }) => {
        const lossy = buildLosslessJpeg(jpeg, bits);
        lossy[segmentAt(lossy, 0xc3) + 1] = 0xc0;
        expect(readLosslessJpeg(lossy)).toBeNull();
        // Guessed from other values than the one to the left.
        const guessed = buildLosslessJpeg(jpeg, bits);
        guessed[segmentAt(guessed, 0xda) + 5 + jpeg.components * 2] = 7;
        expect(readLosslessJpeg(guessed)).toBeNull();
      }),
    );
  });

  it("ends any damage with an error that is expected", async () => {
    const damage = fc.array(fc.tuple(fc.nat(), fc.nat(0xff)), { maxLength: 6 });
    await fc.assert(
      fc.property(picture, damage, fc.nat(), ({ jpeg, bits }, changes, cut) => {
        const bytes = buildLosslessJpeg(jpeg, bits);
        for (const [at, value] of changes) bytes[at % bytes.length] = value;
        for (const end of [bytes.length, cut % bytes.length]) {
          try {
            readLosslessJpeg(bytes.subarray(0, end));
          } catch (error) {
            expect(error).toBeInstanceOf(RangeError);
          }
        }
      }),
      { numRuns: 1000 },
    );
  }, 30_000);
});
