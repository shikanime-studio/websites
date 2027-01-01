import type { Bytes } from "./bytes";
import { Effect } from "effect";
import * as fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { encodeAvifWith } from "../../../encoders/src/avif";
import { programAt } from "../../../encoders/src/testings/programs";
import { withAvifNotes } from "./avif-notes";

let program: WebAssembly.Module;

beforeAll(async () => {
  program = await programAt("@jsquash/avif/codec/enc/avif_enc.wasm");
});

const latin = (bytes: Uint8Array) => String.fromCharCode(...bytes);
const viewOf = (bytes: Bytes) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

/** The first box on this path, without its length and name. */
function boxAt(file: Bytes, path: readonly string[]): Bytes {
  let inside = file;
  for (const name of path) {
    const at = latin(inside).indexOf(name) - 4;
    const length = viewOf(inside).getUint32(at);
    inside = inside.subarray(at + 8, at + length);
  }
  return inside;
}

/** The bytes of everything in the file, by its number. */
function itemsOf(file: Bytes) {
  const body = boxAt(file, ["meta", "iloc"]);
  const view = viewOf(body);
  return new Map(
    Array.from({ length: view.getUint16(6) }, (_, i) => {
      const at = 8 + i * 14;
      const [from, length] = [view.getUint32(at + 6), view.getUint32(at + 10)];
      return [view.getUint16(at), file.slice(from, from + length)];
    }),
  );
}

const picture = fc
  .record({
    width: fc.integer({ min: 1, max: 20 }),
    height: fc.integer({ min: 1, max: 20 }),
    // One that can be seen through has a second picture in it.
    opacity: fc.constantFrom(255, 128),
    gray: fc.nat(255),
  })
  .map(({ width, height, opacity, gray }) => ({
    ...{ width, height, depth: 8 as const, quality: 0.8 },
    pixels: Uint8Array.from({ length: width * height * 4 }, (_, i) =>
      i % 4 === 3 ? opacity : gray,
    ),
  }));

describe("withAvifNotes", () => {
  it("says the colors and the camera, and moves no picture", async () => {
    await fc.assert(
      fc.property(
        picture,
        fc.tuple(fc.nat(0xffff), fc.nat(0xffff)),
        fc.option(fc.uint8Array({ minLength: 1, maxLength: 80 })),
        fc.option(fc.uint8Array({ minLength: 1, maxLength: 80 }), {
          nil: undefined,
        }),
        async (it, codes, exif, packet) => {
          const plain = await Effect.runPromise(encodeAvifWith(program, it));
          const file = withAvifNotes(plain, codes, { exif, packet });
          const colors = boxAt(file, ["meta", "iprp", "ipco", "colr"]);
          expect(latin(colors.subarray(0, 4))).toBe("nclx");
          const view = viewOf(colors);
          expect([view.getUint16(4), view.getUint16(6)]).toEqual(codes);

          const [before, after] = [itemsOf(plain), itemsOf(file)];
          for (const [id, bytes] of before) {
            expect(after.get(id)).toEqual(bytes);
          }
          const added = [...after].filter(([id]) => !before.has(id));
          expect(added.map(([, bytes]) => [...bytes])).toEqual([
            ...(exif ? [[0, 0, 0, 0, ...exif]] : []),
            ...(packet ? [[...packet]] : []),
          ]);
        },
      ),
      { numRuns: 40 },
    );
  });

  it("refuses what is no AVIF", async () => {
    await fc.assert(
      fc.property(fc.uint8Array({ maxLength: 60 }), (bytes) => {
        const file = new Uint8Array(bytes);
        expect(() => withAvifNotes(file, [1, 13], { exif: null })).toThrow();
      }),
    );
  });
});
