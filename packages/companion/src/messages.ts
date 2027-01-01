import { Schema } from "effect";

/**
 * What the companion and the page say to each other, as JSON over a WebSocket
 * on this computer. The greeting is that of `@shikanime-studio/mcp`: neither
 * listens before both have proven that they know the code.
 */

/** Goes up when an older page or companion would not understand. */
export const CompanionVersion = 3;

/** This computer, which no other one can reach. Never another address. */
export const ThisComputer = "127.0.0.1";

/** Where the companion usually listens. There is one of it, for all tabs. */
export const CompanionPort = 47831;

/** The assistants that it knows how to start. */
export const AssistantId = Schema.Literals(["codex", "claude"]);
export type AssistantId = typeof AssistantId.Type;

/** One message of ACP, which only its two ends read. */
export const AcpMessage = Schema.Record(Schema.String, Schema.Unknown);
export type AcpMessage = typeof AcpMessage.Type;

/** An assistant, and whether its program is on this computer. */
export const Found = Schema.Struct({
  id: AssistantId,
  state: Schema.Literals(["ready", "missing"]),
});
export type Found = typeof Found.Type;

/** A camera on a cable, and how it is with that one. */
export const Plugged = Schema.Struct({
  model: Schema.String,
  state: Schema.Literals([
    "ready",
    /** Another program has it. */
    "busy",
    /** It only shows its card. Its menu has to say that a computer controls it. */
    "wrongMode",
  ]),
});
export type Plugged = typeof Plugged.Type;

/** How it is with the cameras on a cable, as far as this computer can tell. */
export const CameraState = Schema.Union([
  /** The program that speaks with cameras is not installed. */
  Schema.TaggedStruct("missing", {}),
  Schema.TaggedStruct("searching", {}),
  /** Another page has them all. */
  Schema.TaggedStruct("busy", {}),
  Schema.TaggedStruct("found", { cameras: Schema.NonEmptyArray(Plugged) }),
]);
export type CameraState = typeof CameraState.Type;

/** A file that a camera made. Its parts follow, until there are `size` bytes. */
export const Shot = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  size: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});
export type Shot = typeof Shot.Type;

export const ToPage = Schema.Union([
  Schema.TaggedStruct("hello", {
    version: Schema.Finite,
    nonce: Schema.String,
  }),
  Schema.TaggedStruct("welcome", {
    proof: Schema.String,
    assistants: Schema.Array(Found),
  }),
  Schema.TaggedStruct("refused", {}),
  Schema.TaggedStruct("acp", { message: AcpMessage }),
  Schema.TaggedStruct("camera", { state: CameraState }),
  Schema.TaggedStruct("shot", Shot.fields),
  Schema.TaggedStruct("part", { bytes: Schema.Uint8ArrayFromBase64 }),
]);
export type ToPage = typeof ToPage.Type;

export const ToCompanion = Schema.Union([
  Schema.TaggedStruct("prove", { nonce: Schema.String, proof: Schema.String }),
  /** Starts an assistant, which ends with the connection. */
  Schema.TaggedStruct("start", { assistant: AssistantId }),
  Schema.TaggedStruct("acp", { message: AcpMessage }),
  /** Waits for photos of all cameras, until the connection ends. */
  Schema.TaggedStruct("shoot", {}),
  /** The page has this one for good, so the copy here can go. */
  Schema.TaggedStruct("kept", { id: Schema.String }),
]);
export type ToCompanion = typeof ToCompanion.Type;
