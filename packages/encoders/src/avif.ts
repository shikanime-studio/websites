import type { EncodeFailed } from "./errors";
import { Effect } from "effect";
import { failedWith, TooManyPixels } from "./errors";
import { compiledOnce } from "./wasm";
import { avifFactory, avifUrl } from "./wasm-files.js";

/** Photos as AVIF, by libavif as jSquash has built it. */

export interface AvifPicture {
  readonly width: number;
  readonly height: number;
  readonly depth: 8 | 10 | 12;
  /** From 0 to 1. */
  readonly quality: number;
  /** Red, green, blue and opacity, from 0 to the most that `depth` has. */
  readonly pixels: Uint8Array | Uint16Array;
}

/** Slower ones make files a little smaller, for many times as long. */
const Speed = 8;
/** From here on color is kept as sharp as brightness is. */
const SharpColor = 0.9;

/** How much of the color is kept, as libavif counts it. */
const Colors = { all: 3, quarter: 1 } as const;

const start = (module: WebAssembly.Module) =>
  avifFactory({
    noInitialRun: true,
    // It stops when it is given no more memory.
    onAbort: () => {
      throw new TooManyPixels();
    },
    instantiateWasm: (imports, started) => {
      const instance = new WebAssembly.Instance(module, imports);
      started(instance);
      return instance.exports;
    },
  });

/** The memory that this takes is given back with every photo. */
const attempt = (
  module: WebAssembly.Module,
  { width, height, depth, quality, pixels }: AvifPicture,
  colors: keyof typeof Colors,
): Effect.Effect<Uint8Array<ArrayBuffer>, EncodeFailed | TooManyPixels> =>
  Effect.tryPromise({
    try: async () => {
      const encoder = await start(module);
      const { buffer, byteOffset, byteLength } = pixels;
      const file = encoder.encode(
        new Uint8Array(buffer, byteOffset, byteLength),
        width,
        height,
        {
          // At 100 it would keep every number, in a file many times as large.
          quality: Math.min(99, Math.round(quality * 100)),
          ...{ qualityAlpha: -1, speed: Speed, bitDepth: depth },
          subsample: Colors[colors],
          ...{ tileRowsLog2: 0, tileColsLog2: 0, denoiseLevel: 0 },
          ...{ chromaDeltaQ: false, sharpness: 0, enableSharpYUV: false },
          tune: 0,
        },
      );
      // It says no more than that, and has at most 2 GB.
      if (!file) throw new TooManyPixels();
      return file;
    },
    catch: failedWith,
  });

/**
 * The file says nothing of the colors that the numbers stand for. Color is kept
 * less sharp when there is no room for more, from some 30 million pixels.
 */
export const encodeAvifWith = (
  module: WebAssembly.Module,
  photo: AvifPicture,
) =>
  photo.quality < SharpColor
    ? attempt(module, photo, "quarter")
    : attempt(module, photo, "all").pipe(
        Effect.catchTag("TooManyPixels", () =>
          attempt(module, photo, "quarter"),
        ),
      );

const program = compiledOnce(avifUrl);

export const encodeAvif = (picture: AvifPicture) =>
  Effect.flatMap(program, (module) => encodeAvifWith(module, picture));
