import { cloned, isObjectWith } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Transferable } from "effect/workers";

/** What the worker that covers removed objects can be asked. */

/** There is no place in the photo to copy from. */
export class NothingAround extends Schema.TaggedError<NothingAround>()(
  "NothingAround",
  {},
) {}

/** Looking for something to copy went wrong, for example for want of memory. */
export class FillFailed extends Schema.TaggedError<FillFailed>()("FillFailed", {
  message: Schema.String,
}) {}

const Bitmap = cloned(isObjectWith<ImageBitmap>("width", "height", "close"));
const isBytes = Schema.is(Schema.Uint8Array);

/** A part of a photo as it was drawn, and what each of its pixels is. */
const PictureSchema = Schema.Struct({
  bitmap: Transferable.schema(Bitmap, (bitmap) => [bitmap]),
  /** A `Pixel` for each. */
  marks: cloned((value): value is Uint8Array => isBytes(value)),
});

export class FillerRpcs extends RpcGroup.make(
  /** What covers the hole. The bitmap is moved to the worker, and then gone. */
  Rpc.make("fill", {
    payload: PictureSchema,
    success: Schema.Array(
      Schema.Struct({
        ...{ column: Schema.Int, row: Schema.Int },
        ...{ across: Schema.Int, down: Schema.Int },
        change: Schema.Tuple([Schema.Finite, Schema.Finite, Schema.Finite]),
      }),
    ),
    error: Schema.Union([NothingAround, FillFailed]),
  }),
) {}
