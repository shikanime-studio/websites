import { Coordinates } from "@shikanime-studio/std";
import * as QuietRpc from "@shikanime-studio/std/rpc";
import { Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { NotAllowed } from "./contract";

/** Where someone is, as their browser tells it. */
export const LivePositionSchema = Schema.Struct({
  lat: Coordinates.Latitude,
  lng: Coordinates.Longitude,
  /** How far off it can be, in meters. */
  accuracy: Schema.Finite.check(
    Schema.isBetween({ minimum: 0, maximum: 100_000 }),
  ),
});
export type LivePosition = (typeof LivePositionSchema)["Type"];

/** Someone who shares where they are, as the others see them. */
export const LivePersonSchema = Schema.Struct({
  /** Tells people of the same name apart. New each time they connect. */
  seat: Schema.String,
  name: Schema.String,
  whose: Schema.Literals(["mine", "theirs"]),
  position: LivePositionSchema,
  /** In milliseconds. */
  seenAt: Schema.Number,
});
export type LivePerson = (typeof LivePersonSchema)["Type"];

/** What a page and the room of a sortie say to each other, over one socket. */
export class LiveRpcs extends RpcGroup.make(
  /** Everyone who shares, now and each time that something changes. */
  QuietRpc.make("watchPeople", {
    success: Schema.Array(LivePersonSchema),
    error: NotAllowed,
    stream: true,
  }),
  /** Closing the socket takes the position away again. */
  QuietRpc.make("sharePosition", {
    payload: LivePositionSchema,
    error: NotAllowed,
  }),
  /** For who stopped while their connection was lost. */
  QuietRpc.make("forgetMe", { error: NotAllowed }),
) {}
