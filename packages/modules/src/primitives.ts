import type { Effect } from "effect";
import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Address } from "./capability";

/** What the app does for a module, once that is allowed. */

const PixelsShape = Schema.Struct({
  width: Schema.Int,
  height: Schema.Int,
  /** Red, green, blue and how solid it is, from 0 to 255, row by row. */
  data: Schema.instanceOf(Uint8ClampedArray),
});
/** A photo as it is drawn now. It may be smaller than the real one. */
export const Pixels = cloned(Schema.is(PixelsShape));
export type Pixels = typeof Pixels.Type;

/** What there is to know of a photo beside its pixels. */
export const Facts = Schema.Struct({
  name: Schema.String,
  /** When it was taken, as in its file: no time zone. */
  takenAt: Schema.optionalKey(Schema.String),
  place: Schema.optionalKey(
    Schema.Struct({ latitude: Schema.Finite, longitude: Schema.Finite }),
  ),
  stars: Schema.Int,
});
export type Facts = typeof Facts.Type;

/** How tools are set, by the id of the tool and then of its slider. */
export const Settings = Schema.Record(
  Schema.String,
  Schema.Record(Schema.String, Schema.Finite),
);
export type Settings = typeof Settings.Type;

/** What to send to an address. Nothing of the person's sign-ins goes along. */
export const Outgoing = Schema.Struct({
  address: Address,
  /** What follows the address. */
  path: Schema.String.check(Schema.isStartingWith("/")),
  method: Schema.Literals(["GET", "POST"]),
  /** Sent as JSON. */
  body: Schema.optionalKey(Schema.Json),
});
export type Outgoing = typeof Outgoing.Type;

/** What came back from an address. */
export const Incoming = Schema.Struct({
  status: Schema.Int,
  text: Schema.String,
});
export type Incoming = typeof Incoming.Type;

/** It was allowed, and the app could not do it all the same. */
export class NotDone extends Schema.TaggedError<NotDone>()("NotDone", {
  message: Schema.String,
}) {}

/** What a module keeps for itself. */
export const Kept = Schema.Record(Schema.String, Schema.Json);
export type Kept = typeof Kept.Type;

/** The app gives these. None of them asks: the gate does that. */
export interface Primitives {
  readonly look: Effect.Effect<Pixels, NotDone>;
  readonly know: Effect.Effect<Facts, NotDone>;
  readonly edit: (settings: Settings) => Effect.Effect<void, NotDone>;
  readonly send: (outgoing: Outgoing) => Effect.Effect<Incoming, NotDone>;
  readonly kept: Effect.Effect<Kept, NotDone>;
  readonly keep: (kept: Kept) => Effect.Effect<void, NotDone>;
}
