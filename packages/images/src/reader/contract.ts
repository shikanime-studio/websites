import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { UnreadablePhoto } from "../errors";
import { BlobSchema, photoFields } from "../worker/cloned-schemas";

/** What the worker that reads photos can be asked. */

const Tags = cloned(
  Schema.is(
    Schema.Array(
      Schema.Struct({ tagId: Schema.Finite, value: Schema.Unknown }),
    ),
  ),
);

export class ReaderRpcs extends RpcGroup.make(
  Rpc.make("exif", {
    payload: photoFields,
    success: Tags,
    error: UnreadablePhoto,
  }),
  /** A small WebP. */
  Rpc.make("thumbnail", {
    payload: { ...photoFields, longEdge: Schema.Finite },
    success: BlobSchema,
    error: UnreadablePhoto,
  }),
) {}
