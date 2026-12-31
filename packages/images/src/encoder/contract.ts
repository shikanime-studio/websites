import { EncodeFailed, TooManyPixels } from "@shikanime-studio/encoders/errors";
import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Transferable } from "effect/workers";

/** What the worker that writes pictures as files can be asked. */

type Bytes = Uint8Array<ArrayBuffer>;

const isBytes = (value: unknown): value is Uint8Array =>
  value instanceof Uint8Array;
/** Those that a file can be made of. */
const isFile = (value: unknown): value is Bytes =>
  isBytes(value) && value.buffer instanceof ArrayBuffer;
const isWords = (value: unknown): value is Uint16Array =>
  value instanceof Uint16Array;

/** All that a buffer holds goes along, so it has to be of these alone. */
const moved = <A extends ArrayBufferView>(is: (value: unknown) => value is A) =>
  Transferable.schema(cloned(is), ({ buffer }) =>
    buffer instanceof ArrayBuffer ? [buffer] : [],
  );

const size = { width: Schema.Finite, height: Schema.Finite };
const answer = {
  success: moved(isFile),
  error: Schema.Union([EncodeFailed, TooManyPixels]),
};

export class EncoderRpcs extends RpcGroup.make(
  /** The pixels are moved to the worker, and then gone. */
  Rpc.make("avif", {
    payload: {
      ...size,
      depth: Schema.Literals([8, 10, 12]),
      quality: Schema.Finite,
      pixels: Schema.Union([moved(isBytes), moved(isWords)]),
    },
    ...answer,
  }),
  /** The pixels are moved to the worker, and then gone. */
  Rpc.make("jxl", {
    payload: {
      ...size,
      depth: Schema.Literals([8, 10, 12, 16]),
      channels: Schema.Literals([3, 4]),
      pixels: moved(isWords),
      chromaticities: Schema.Array(Schema.Finite),
      transfer: Schema.Union([
        Schema.Literals(["srgb", "pq"]),
        Schema.Struct({ gamma: Schema.Finite }),
      ]),
      peakNits: Schema.optionalKey(Schema.Finite),
      distance: Schema.Finite,
      exif: Schema.optionalKey(Schema.NullOr(cloned(isBytes))),
    },
    ...answer,
  }),
) {}
