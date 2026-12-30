import type { EncodeFailed } from "./errors";
import { Effect, Schema } from "effect";
import { failedWith, TooManyPixels } from "./errors";
import { compiledOnce } from "./wasm";
import { jxlUrl } from "./wasm-files.js";

/** Photos as JPEG XL, by libjxl. `../jxl/build.sh` makes the program. */

/** How libjxl names the ways from light to a number. */
const Transfers = { srgb: 13, pq: 16, gamma: 65535 } as const;

export interface JxlPicture {
  readonly width: number;
  readonly height: number;
  readonly depth: 8 | 10 | 12 | 16;
  /** Opacity comes after red, green and blue when there are 4. */
  readonly channels: 3 | 4;
  /** From 0 to 65535, whatever the `depth`. */
  readonly pixels: Uint16Array;
  /** The x and y of white, red, green and blue. */
  readonly chromaticities: readonly number[];
  readonly transfer: "srgb" | "pq" | { readonly gamma: number };
  /** The brightest light there is, in nits, where the numbers stand for it. */
  readonly peakNits?: number;
  /**
   * How far it may be from the original: 0 is no loss at all, and at 1 nobody
   * sees one.
   */
  readonly distance: number;
  /** As a TIFF of its own, starting with its header. */
  readonly exif?: Uint8Array | null;
}

/** Higher ones make files a little smaller, for many times as long. */
const Effort = { lossless: 3, lossy: 5 };

/** What stopped it, by the numbers in `../jxl/encoder.cpp`. */
const Failures = [
  "",
  "it could not start",
  "it refused the size or the depth",
  "it refused the colors",
  "it refused the quality",
  "it refused the camera's data",
  "it refused the pixels",
  "it could not finish",
];

const isFunction = Schema.declare(
  (value): value is (...values: readonly number[]) => number =>
    typeof value === "function",
);

const Exports = Schema.Struct({
  memory: Schema.instanceOf(WebAssembly.Memory),
  _initialize: isFunction,
  jxl_alloc: isFunction,
  jxl_encode: isFunction,
  jxl_output: isFunction,
  jxl_output_size: isFunction,
});

const start = (module: WebAssembly.Module) => {
  const nothing = () => 0;
  const { exports } = new WebAssembly.Instance(module, {
    env: { emscripten_notify_memory_growth: nothing },
    // It has no files, and what it would write to one is dropped.
    wasi_snapshot_preview1: {
      // It stops when it is given no more memory.
      proc_exit: () => {
        throw new TooManyPixels();
      },
      ...{ fd_close: nothing, fd_write: nothing, fd_seek: nothing },
    },
  });
  const encoder = Schema.decodeUnknownSync(Exports)({ ...exports });
  encoder._initialize();
  return encoder;
};

function encode(
  module: WebAssembly.Module,
  picture: JxlPicture,
): Uint8Array<ArrayBuffer> {
  const { width, height, channels, depth, transfer, distance } = picture;
  const { memory, ...encoder } = start(module);

  /** Where these are in the memory of the encoder. */
  const give = (values: ArrayBufferView): number => {
    // Beyond 2 GB the encoder answers with addresses below 0.
    const at = encoder.jxl_alloc(values.byteLength) >>> 0;
    if (at === 0) throw new TooManyPixels();
    new Uint8Array(memory.buffer).set(
      new Uint8Array(values.buffer, values.byteOffset, values.byteLength),
      at,
    );
    return at;
  };

  const exif = picture.exif
    ? // How far the TIFF is from here: right behind.
      Uint8Array.of(0, 0, 0, 0, ...picture.exif)
    : new Uint8Array();
  const failure = encoder.jxl_encode(
    give(picture.pixels),
    ...[width, height, channels, depth],
    give(Float64Array.from(picture.chromaticities)),
    typeof transfer === "string" ? Transfers[transfer] : Transfers.gamma,
    typeof transfer === "string" ? 0 : 1 / transfer.gamma,
    picture.peakNits ?? 0,
    distance,
    distance > 0 ? Effort.lossy : Effort.lossless,
    exif.length > 0 ? give(exif) : 0,
    exif.length,
  );
  if (failure !== 0) {
    throw new Error(`JPEG XL: ${Failures[failure] ?? `failure ${failure}`}`);
  }
  const at = encoder.jxl_output() >>> 0;
  return new Uint8Array(memory.buffer).slice(
    at,
    at + encoder.jxl_output_size(),
  );
}

/** The memory that this takes is given back with every photo. */
export const encodeJxlWith = (
  module: WebAssembly.Module,
  picture: JxlPicture,
): Effect.Effect<Uint8Array<ArrayBuffer>, EncodeFailed | TooManyPixels> =>
  Effect.try({ try: () => encode(module, picture), catch: failedWith });

const program = compiledOnce(jxlUrl);

export const encodeJxl = (picture: JxlPicture) =>
  Effect.flatMap(program, (module) => encodeJxlWith(module, picture));
