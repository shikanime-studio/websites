import { Schema } from "effect";

/**
 * What the bridge and the page say to each other, as JSON over a WebSocket on
 * this computer. Neither listens to the other before both have proven that
 * they know the pairing code, which itself is never sent.
 */

/** Goes up when an older page or bridge would not understand. */
export const WireVersion = 1;

/**
 * Where a bridge listens: on the first of these that is free, since every
 * assistant app starts a bridge of its own.
 */
export const BridgePorts = [47821, 47822, 47823, 47824] as const;

export const ToPageSchema = Schema.Union([
  Schema.TaggedStruct("hello", {
    version: Schema.Finite,
    nonce: Schema.String,
  }),
  Schema.TaggedStruct("welcome", { proof: Schema.String }),
  Schema.TaggedStruct("refused", {}),
  /** Another tab of Fade has taken over. */
  Schema.TaggedStruct("replaced", {}),
  Schema.TaggedStruct("call", {
    id: Schema.Finite,
    tool: Schema.String,
    input: Schema.Unknown,
    /** The name the assistant goes by. */
    by: Schema.String,
  }),
]);
export type ToPage = typeof ToPageSchema.Type;

export const AnswerSchema = Schema.Union([
  Schema.TaggedStruct("answer", {
    id: Schema.Finite,
    value: Schema.Unknown,
    /** A picture that goes with it, as base64. */
    image: Schema.optionalKey(
      Schema.Struct({ data: Schema.String, mimeType: Schema.String }),
    ),
  }),
  Schema.TaggedStruct("failure", {
    id: Schema.Finite,
    message: Schema.String,
  }),
]);
export type Answer = typeof AnswerSchema.Type;

export const ToBridgeSchema = Schema.Union([
  Schema.TaggedStruct("prove", { nonce: Schema.String, proof: Schema.String }),
  AnswerSchema,
]);
export type ToBridge = typeof ToBridgeSchema.Type;
