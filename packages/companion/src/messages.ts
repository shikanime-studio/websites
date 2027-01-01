import { Schema } from "effect";

/**
 * What the companion and the page say to each other, as JSON over a WebSocket
 * on this computer. The greeting is that of `@shikanime-studio/mcp`: neither
 * listens before both have proven that they know the code.
 */

/** Goes up when an older page or companion would not understand. */
export const CompanionVersion = 1;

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
]);
export type ToPage = typeof ToPage.Type;

export const ToCompanion = Schema.Union([
  Schema.TaggedStruct("prove", { nonce: Schema.String, proof: Schema.String }),
  /** Starts an assistant, which ends with the connection. */
  Schema.TaggedStruct("start", { assistant: AssistantId }),
  Schema.TaggedStruct("acp", { message: AcpMessage }),
]);
export type ToCompanion = typeof ToCompanion.Type;
