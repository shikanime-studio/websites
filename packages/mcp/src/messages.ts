import { Schema } from "effect";

/**
 * What the bridge and the page say to each other, as JSON over a WebSocket on
 * this computer. Neither listens to the other before both have proven that
 * they know the key of the same person, which itself is never sent. A page and the room
 * of its app say the same, without that, as the app knows who is signed in.
 */

/** Goes up when an older page or bridge would not understand. */
export const WireVersion = 3;

/**
 * Ends the address of a page that a program sends the user to. The page then
 * looks for programs on this computer, which it does on no other device.
 */
export const programHash = "#computer";

/** What an assistant is told of a tool that only the page knows. */
export const ToldToolSchema = Schema.Struct({
  /** As MCP allows them, with room for the name of the app in front. */
  name: Schema.String.check(Schema.isPattern(/^[\w-]{1,100}$/)),
  title: Schema.String,
  description: Schema.String,
  edits: Schema.Boolean,
  /** As JSON Schema. The page checks what comes in. */
  inputSchema: Schema.Record(Schema.String, Schema.Unknown),
});
export type ToldTool = typeof ToldToolSchema.Type;

/**
 * Where a bridge listens: on the first of these that is free, since every
 * assistant app starts a bridge of its own.
 */
export const BridgePorts = [47821, 47822, 47823, 47824] as const;

/**
 * What a page says to the room of its app to be heard of, and what it hears
 * back. The platform of the room answers it, so that the room can sleep on.
 */
export const HereSchema = Schema.TaggedStruct("here", {});
export const hereText = Schema.encodeSync(Schema.fromJsonString(HereSchema))({
  _tag: "here",
});

export const ToPageSchema = Schema.Union([
  HereSchema,
  Schema.TaggedStruct("hello", {
    version: Schema.Finite,
    nonce: Schema.String,
  }),
  Schema.TaggedStruct("welcome", { proof: Schema.String }),
  Schema.TaggedStruct("refused", {}),
  /** Another tab of the same app has taken over. */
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
  HereSchema,
  Schema.TaggedStruct("prove", { nonce: Schema.String, proof: Schema.String }),
  AnswerSchema,
  /** All that it adds to the tools that the bridge knows, after each change. */
  Schema.TaggedStruct("tools", { tools: Schema.Array(ToldToolSchema) }),
]);
export type ToBridge = typeof ToBridgeSchema.Type;
