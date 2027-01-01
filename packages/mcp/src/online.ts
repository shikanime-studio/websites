import type { Duration } from "effect";
import type { SiteOfApp, ToolApp } from "./apps";
import type { AppBridge } from "./bridge";
import {
  assistantAddress,
  assistantHeader,
} from "@shikanime-studio/sdk/assistants";
import { Effect, Schema } from "effect";
import { McpProtocol } from "effect/ai";
import { FetchHttpClient } from "effect/http";
import { apps } from "./apps";
import { PageAway, PageFailed } from "./bridge";
import { nameOf } from "./names";
import { AwayMark } from "./server";

/**
 * Asking an app online, for when no tab of it is open on this computer. The
 * address that assistants elsewhere use passes it on to another device.
 */

export interface OnlineOptions {
  readonly siteOfApp: SiteOfApp;
  /** What lets this program in, or null while nothing does. */
  readonly token: Effect.Effect<string | null>;
  /** How long the app may take. */
  readonly answer: Duration.Input;
}

const TextSchema = Schema.Struct({
  type: Schema.Literal("text"),
  text: Schema.String,
});
const ImageSchema = Schema.Struct({
  type: Schema.Literal("image"),
  data: Schema.String,
  mimeType: Schema.String,
});

const AnswerSchema = Schema.Struct({
  result: Schema.Struct({
    _meta: Schema.optionalKey(
      Schema.Struct({ [AwayMark]: Schema.optionalKey(Schema.Boolean) }),
    ),
    isError: Schema.optionalKey(Schema.Boolean),
    structuredContent: Schema.optionalKey(Schema.Unknown),
    content: Schema.Array(Schema.Union([TextSchema, ImageSchema])),
  }),
});
type Result = (typeof AnswerSchema.Type)["result"];

/** The answer of the tab, as if it were on this computer. */
const answerIn = Effect.fnUntraced(function* (result: Result) {
  if (result._meta?.[AwayMark]) return yield* new PageAway();
  const { content, structuredContent: value } = result;
  if (result.isError) {
    const message = content
      .flatMap((part) => (part.type === "text" ? [part.text] : []))
      .join("\n");
    return yield* new PageFailed({ message });
  }
  const image = content.find((part) => part.type === "image");
  return {
    ...{ _tag: "answer" as const, id: 0, value },
    ...(image && { image: { data: image.data, mimeType: image.mimeType } }),
  };
});

/** Calls a tool at the address of an app. */
const callAt = Effect.fnUntraced(function* (
  address: string,
  token: string,
  { name, input, by }: { name: string; input: unknown; by: string },
) {
  const send = yield* FetchHttpClient.Fetch;
  const response = yield* Effect.tryPromise((signal) =>
    send(address, {
      method: "POST",
      headers: {
        accept: "application/json, text/event-stream",
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        // Without it, an answer comes as the first MCP over HTTP had it.
        "mcp-protocol-version": McpProtocol.v2025_11_25.protocolVersion,
        [assistantHeader]: encodeURIComponent(by),
      },
      body: JSON.stringify({
        ...{ jsonrpc: "2.0", id: 1, method: "tools/call" },
        params: { name, arguments: input },
      }),
      signal,
    }),
  );
  const said = yield* Effect.tryPromise((): Promise<unknown> =>
    response.json(),
  );
  return (yield* Schema.decodeUnknownEffect(AnswerSchema)(said)).result;
});

const outOfReach = (error: unknown) =>
  Effect.andThen(
    Effect.logDebug("The app is out of reach online:", error),
    Effect.fail(new PageAway()),
  );

/** Has the tab of an app do it that is open on another device. */
export const askOnline =
  ({ siteOfApp, token, answer }: OnlineOptions) =>
  (app: ToolApp): AppBridge["ask"] =>
    Effect.fnUntraced(function* ({ tool, input, by }) {
      const pass = yield* token;
      if (pass === null) return yield* new PageAway();
      const asked = { name: nameOf(app, tool), input, by };
      const message = `${apps[app].title} took too long to answer.`;
      const result = yield* callAt(
        assistantAddress(siteOfApp(app)),
        pass,
        asked,
      ).pipe(
        // It may have been done all the same, so nobody asks again by itself.
        Effect.timeoutOrElse({
          duration: answer,
          orElse: () => Effect.fail(new PageFailed({ message })),
        }),
        Effect.catchTags({
          UnknownError: (error) => outOfReach(error),
          SchemaError: (error) => outOfReach(error),
        }),
      );
      return yield* answerIn(result);
    });
