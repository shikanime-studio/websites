import type { Rpc, RpcGroup } from "effect/rpc";
import type { FromServerEncoded } from "effect/rpc/RpcMessage";
import { effectTracing } from "@shikanime-studio/devtools/effect";
import { Effect, identity, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";

/** What a page hears of a mistake of ours. The rest is in the log. */
const hidden = "Something went wrong on the server";

/**
 * A defect says what we did not plan for, in the words of whatever broke: the
 * database's hold the question it was asked, and what was in it.
 */
const withoutDefects = (response: FromServerEncoded): FromServerEncoded => {
  if (response._tag === "Defect") return { ...response, defect: hidden };
  if (response._tag !== "Exit" || response.exit._tag === "Success") {
    return response;
  }
  const cause = response.exit.cause.map((reason) =>
    reason._tag === "Die" ? { ...reason, defect: hidden } : reason,
  );
  return { ...response, exit: { _tag: "Failure", cause } };
};

/**
 * `RpcServer.toHttpEffect`, that keeps defects to itself. Only JSON can be
 * looked into: Boites, whose answers are bytes already, still sends them.
 */
const toHttpEffect = Effect.fnUntraced(function* <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
) {
  const { httpEffect, protocol } = yield* RpcServer.makeProtocolWithHttpEffect(
    {},
  );
  const { contentType } = yield* RpcSerialization.RpcSerialization;
  const shown = contentType.includes("json") ? withoutDefects : identity;
  yield* RpcServer.make(group).pipe(
    Effect.provideService(RpcServer.Protocol, {
      ...protocol,
      send: (client, response, transferables) =>
        protocol.send(client, shown(response), transferables),
    }),
    Effect.forkScoped,
  );
  return yield* httpEffect;
});

/**
 * Answers one RPC request, whether it came over the network or from a loader.
 * What the handlers' layer says of logs and traces holds for all of it.
 */
export function answerRpc<Rpcs extends Rpc.Any, E>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>,
    E
  >,
  request: Request,
  /** The same as the client has: another one for calls with files in them. */
  serialization = RpcSerialization.layerJson,
): Promise<Response> {
  const answer = Effect.gen(function* () {
    // What answers lives until the last byte is sent, and not only until the
    // first: a file goes out while it is read.
    // The devtools come last: when asked for, they show what the handlers do.
    const services = yield* Layer.build(
      Layer.mergeAll(handlers, serialization, effectTracing),
    );
    return yield* Effect.provide(toHttpEffect(group), services);
  });
  return toWebHandler(answer)(request);
}
