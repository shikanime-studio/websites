import { Effect } from "effect";
import * as fc from "fast-check";
import { initSync, JxlImage } from "jxl-oxide-wasm";
import { beforeAll, describe, expect, it } from "vitest";
import { encodeJxlWith } from "./jxl";
import { anyPicture } from "./testings/picture";
import { readPng } from "./testings/png";
import { programAt } from "./testings/programs";

let program: WebAssembly.Module;

beforeAll(async () => {
  program = await programAt("../jxl.wasm");
  initSync({ module: await programAt("jxl-oxide-wasm/module.wasm") });
});

const Srgb = [0.3127, 0.329, 0.64, 0.33, 0.3, 0.6, 0.15, 0.06];

/** The numbers that a program of others reads from it. */
async function read(file: Uint8Array) {
  const image = new JxlImage();
  image.feedBytes(file);
  expect(image.tryInit()).toBe(true);
  return readPng(image.render().encodeToPng());
}

describe("encodeJxlWith", () => {
  it("loses nothing when nothing may be lost", async () => {
    await fc.assert(
      fc.property(
        anyPicture,
        fc.constantFrom(8 as const, 16 as const),
        async (picture, depth) => {
          const most = 2 ** depth - 1;
          // As many bits as the file has.
          const pixels = picture.pixels.map(
            (it) => (Math.round((it / 0xffff) * most) * 0xffff) / most,
          );
          const file = await Effect.runPromise(
            encodeJxlWith(program, {
              ...{ ...picture, pixels, depth, chromaticities: Srgb },
              ...{ transfer: "srgb", distance: 0 },
            }),
          );
          const found = await read(file);
          expect(found).toMatchObject({
            ...{ width: picture.width, height: picture.height },
          });
          expect(found.values).toEqual(Array.from(pixels));
        },
      ),
      { numRuns: 30 },
    );
  });

  it("has the camera's data as it was given", async () => {
    await fc.assert(
      fc.property(
        anyPicture,
        fc.uint8Array({ minLength: 8, maxLength: 60 }),
        async (picture, exif) => {
          const file = await Effect.runPromise(
            encodeJxlWith(program, {
              ...{ ...picture, depth: 8, chromaticities: Srgb, exif },
              ...{ transfer: "srgb", distance: 1 },
            }),
          );
          const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);
          expect(text(file)).toContain(`Exif\0\0\0\0${text(exif)}`);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("fails when it is given a size that nothing has", async () => {
    const error = await Effect.runPromise(
      Effect.flip(
        encodeJxlWith(program, {
          ...{ width: 0, height: 0, channels: 3, depth: 8 },
          ...{ pixels: new Uint16Array(4), chromaticities: Srgb },
          ...{ transfer: "srgb", distance: 1 },
        }),
      ),
    );
    expect(error._tag).toBe("EncodeFailed");
  });
});
