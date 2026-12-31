import type { FoundPeople } from "@shikanime-studio/images/people";
import { SpotSchema } from "@shikanime-studio/images";
import { FoundPeopleSchema } from "@shikanime-studio/images/people";
import { cloned, isObjectWith } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Transferable } from "effect/workers";

/** What the worker that finds what there is to cover can be asked. */

/** Looking for it went wrong, for example for want of memory. */
export class SearchFailed extends Schema.TaggedError<SearchFailed>()(
  "SearchFailed",
  { message: Schema.String },
) {}

const Bitmap = cloned(isObjectWith<ImageBitmap>("width", "height", "close"));
const isFound = Schema.is(FoundPeopleSchema);
const People = cloned((value): value is FoundPeople => isFound(value));
const PhotoSize = Schema.Struct({
  width: Schema.Finite,
  height: Schema.Finite,
});

const { x, y, size, path } = SpotSchema.fields;
const Shapes = Schema.Array(Schema.Struct({ x, y, size, path }));

/** What small spots to look for in a photo, and what covers some already. */
export const SearchSchema = Schema.Struct({
  people: People,
  /** The size of all of the photo, which can be larger than what was drawn. */
  photo: PhotoSize,
  /** From 0, only what stands out, to 1. */
  sensitivity: Schema.Finite,
  on: Schema.Literals(["skin", "clothes"]),
  spots: Schema.Array(SpotSchema),
});
export type Search = typeof SearchSchema.Type;

export class SpotFinderRpcs extends RpcGroup.make(
  /** Spots over blemishes or lint. The bitmap is moved, and then gone. */
  Rpc.make("blemishes", {
    payload: Schema.Struct({
      ...SearchSchema.fields,
      bitmap: Transferable.schema(Bitmap, (bitmap) => [bitmap]),
    }),
    success: Schema.Array(SpotSchema),
    error: SearchFailed,
  }),
  /** Shapes over everyone in the background. */
  Rpc.make("bystanders", {
    payload: { people: People, photo: PhotoSize },
    success: Schema.Array(Schema.Struct({ shapes: Shapes, others: Shapes })),
    error: SearchFailed,
  }),
) {}
