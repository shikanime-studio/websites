import type { Blemish } from "@shikanime-studio/people";
import type { Findings, Sorted } from "./shoot";
import { OutlineSchema } from "@shikanime-studio/images/people";
import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { TiltLimitsSchema } from "../crop/tilt";
import { WallLimitsSchema, WallsSchema } from "../crop/walls";
import { FindingsSchema, SortedSchema } from "./shoot";

/** What the worker that judges the photos of a shoot can be asked. */

/** A photo could not be looked at, for example for want of memory. */
export class LookFailed extends Schema.TaggedError<LookFailed>()("LookFailed", {
  message: Schema.String,
}) {}

const BlobSchema = cloned((value): value is Blob => value instanceof Blob);
const isPicture = Schema.is(
  Schema.Struct({
    width: Schema.Int,
    height: Schema.Int,
    data: Schema.instanceOf(Uint8ClampedArray),
  }),
);
const PictureSchema = cloned((value): value is Blemish.Picture =>
  isPicture(value),
);
const isShoot = Schema.is(Schema.Array(Schema.UndefinedOr(FindingsSchema)));
const isFindings = Schema.is(FindingsSchema);
const isSorted = Schema.is(SortedSchema);

export class ShootJudgeRpcs extends RpcGroup.make(
  /** What a photo says of itself. */
  Rpc.make("look", {
    payload: {
      /** The photo as its camera shows it, and large enough to see eyes. */
      picture: BlobSchema,
      /** All of its file, to know it from others. */
      file: BlobSchema,
      /** The faces in it, or nothing when no one looked for them. */
      outlines: Schema.NullOr(Schema.Array(OutlineSchema)),
    },
    success: cloned((value): value is Findings => isFindings(value)),
    error: LookFailed,
  }),
  /** How far a picture leans, by its long lines. */
  Rpc.make("tilt", {
    payload: { picture: PictureSchema, limits: TiltLimitsSchema },
    success: Schema.NullOr(Schema.Finite),
  }),
  /** How far walls in a picture lean towards each other. */
  Rpc.make("walls", {
    payload: { picture: PictureSchema, limits: WallLimitsSchema },
    success: Schema.NullOr(WallsSchema),
  }),
  /** Puts what was found in each photo of a shoot next to each other. */
  Rpc.make("sort", {
    payload: {
      shoot: cloned((value): value is ReadonlyArray<Findings | undefined> =>
        isShoot(value),
      ),
    },
    success: cloned((value): value is Sorted => isSorted(value)),
  }),
) {}
