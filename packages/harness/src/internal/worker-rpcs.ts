import type { AnyMessage } from "@agentclientprotocol/sdk/unstable";
import { cloned } from "@shikanime-studio/std/cloned";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { OwnKey } from "../own-key";

/**
 * What the worker that thinks can be asked. It has one conversation, and both
 * ways of it carry the messages of ACP as they are.
 */

const isMessage = Schema.is(Schema.Struct({ jsonrpc: Schema.Literal("2.0") }));

/** The SDK of ACP reads all of it at either end. This only tells it apart. */
export const Message = cloned((value): value is AnyMessage => isMessage(value));

export class ThinkingRpcs extends RpcGroup.make(
  /** Begins the conversation, and answers with all that the harness says. */
  Rpc.make("listen", {
    payload: {
      model: OwnKey,
      instructions: Schema.String,
      mostRounds: Schema.Int,
      remembers: Schema.Int,
      sumsUpAt: Schema.Int,
      shareOfRoom: Schema.Finite,
    },
    success: Message,
    stream: true,
  }),
  /** Tells the harness something of the app. */
  Rpc.make("tell", { payload: { message: Message } }),
) {}
