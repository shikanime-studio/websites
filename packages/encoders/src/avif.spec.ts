import avifDecoder from "@jsquash/avif/codec/dec/avif_dec.js";
import { Effect } from "effect";
import * as fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { encodeAvifWith } from "./avif";
import { programAt } from "./testings/programs";

let program: WebAssembly.Module;
let decode: (file: Uint8Array) => ImageData;

beforeAll(async () => {
  program = await programAt("@jsquash/avif/codec/enc/avif_enc.wasm");
  const decoder = await programAt("@jsquash/avif/codec/dec/avif_dec.wasm");
  const started = await avifDecoder({
    noInitialRun: true,
    instantiateWasm: (
      imports: WebAssembly.Imports,
      done: (instance: WebAssembly.Instance) => void,
    ) => {
      const instance = new WebAssembly.Instance(decoder, imports);
      done(instance);
      return instance.exports;
    },
  });
  decode = (file) => started.decode(file, 8);
});

const level = fc.double({ min: 0, max: 1, noNaN: true });

describe("encodeAvifWith", () => {
  it("keeps the size and the colors, in every depth", async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 40 }),
        fc.integer({ min: 1, max: 40 }),
        fc.constantFrom(8 as const, 10 as const, 12 as const),
        fc.tuple(level, level, level, level),
        fc.double({ min: 0.5, max: 1, noNaN: true }),
        async (width, height, depth, color, quality) => {
          const most = 2 ** depth - 1;
          const numbers = Array.from({ length: width * height * 4 }, (_, i) =>
            Math.round(color[i % 4]! * most),
          );
          const pixels =
            depth === 8 ? Uint8Array.from(numbers) : Uint16Array.from(numbers);
          const file = await Effect.runPromise(
            encodeAvifWith(program, { width, height, depth, quality, pixels }),
          );
          const read = decode(file);
          expect([read.width, read.height]).toEqual([width, height]);
          read.data.forEach((value, i) => {
            const error = Math.abs(value / 0xff - color[i % 4]!);
            expect(error).toBeLessThan(0.04);
          });
        },
      ),
      { numRuns: 25 },
    );
  });
});
