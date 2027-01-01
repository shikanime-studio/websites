import type { AnyMessage } from "@agentclientprotocol/sdk/unstable";
import { Schema } from "effect";
import { ModelFailed } from "../../model";
import { Description, Picture } from "../../tool";

/** What both sides send each other inside of ACP's own messages. */

const isOfAcp = Schema.is(Schema.Struct({ jsonrpc: Schema.Literal("2.0") }));

/** The SDK of ACP reads all of it at either end. This only tells it apart. */
export const isMessage = (value: unknown): value is AnyMessage =>
  isOfAcp(value);

/** The tools of an app, as MCP lists them. */
export const Listed = Schema.Struct({ tools: Schema.Array(Description) });

export const TextPart = Schema.Struct({
  type: Schema.Literal("text"),
  text: Schema.String,
});

export const PicturePart = Schema.Struct({
  type: Schema.Literal("image"),
  ...Picture.fields,
});

/** What a tool says, as MCP has it. */
export const ToolAnswer = Schema.Struct({
  content: Schema.Array(Schema.Union([TextPart, PicturePart])),
  isError: Schema.optionalKey(Schema.Boolean),
});
export type ToolAnswer = typeof ToolAnswer.Type;

/** Why an ask failed, sent with the error of ACP. */
export const Why = Schema.Struct({ reason: ModelFailed.fields.reason });

/** One use of a tool, as MCP asks for it. The tool reads what it is given. */
export const ToolCall = Schema.Struct({
  name: Schema.String,
  arguments: Schema.optionalKey(Schema.Unknown),
});
