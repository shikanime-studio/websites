import type { FoundPeople } from "@shikanime-studio/images/people";
import {
  BodySchema,
  FoundPeopleSchema,
  OutlineSchema,
} from "@shikanime-studio/images/people";
import { cloned, isObjectWith } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { Transferable } from "effect/workers";
import { PeopleError } from "../../people-error";

/** What the worker that finds people can be asked. */

const Bitmap = cloned(isObjectWith<ImageBitmap>("width", "height", "close"));
const isFound = Schema.is(FoundPeopleSchema);

export class PeopleRpcs extends RpcGroup.make(
  /** Who is in a photo. It is moved to the worker, and gone afterwards. */
  Rpc.make("find", {
    payload: Schema.Struct({
      photo: Transferable.schema(Bitmap, (photo) => [photo]),
    }),
    success: cloned((value): value is FoundPeople => isFound(value)),
    error: PeopleError,
  }),
  /** The bodies of the people who were found in a photo. It is moved as well. */
  Rpc.make("findBodies", {
    payload: Schema.Struct({
      photo: Transferable.schema(Bitmap, (photo) => [photo]),
      people: cloned((value): value is FoundPeople => isFound(value)),
    }),
    success: Schema.Array(BodySchema),
    error: PeopleError,
  }),
  /** Their hands and nails, as outlines. It is moved as well. */
  Rpc.make("findHands", {
    payload: Schema.Struct({
      photo: Transferable.schema(Bitmap, (photo) => [photo]),
      people: cloned((value): value is FoundPeople => isFound(value)),
    }),
    success: Schema.Array(OutlineSchema),
    error: PeopleError,
  }),
) {}
