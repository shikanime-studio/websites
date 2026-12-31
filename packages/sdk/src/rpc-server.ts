import type { Rpc, RpcGroup } from "effect/rpc";
import type { FromServerEncoded } from "effect/rpc/RpcMessage";
import { effectTracing } from "@shikanime-studio/devtools/effect";
import { hiddenDefect } from "@shikanime-studio/std/rpc";
import { Effect, identity, Layer, Option, Tracer } from "effect";
import { Headers, HttpTraceContext } from "effect/http";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";

/**
 * A defect says what we did not plan for, in the words of whatever broke: the
 * database's hold the question it was asked, and what was in it.
 */
const withoutDefects = (response: FromServerEncoded): FromServerEncoded => {
  if (response._tag === "Defect") return { ...response, defect: hiddenDefect };
  if (response._tag !== "Exit" || response.exit._tag === "Success") {
    return response;
  }
  const cause = response.exit.cause.map((reason) =>
    reason._tag === "Die" ? { ...reason, defect: hiddenDefect } : reason,
  );
  return { ...response, exit: { _tag: "Failure", cause } };
};

/**
 * `RpcServer.toHttpEffect`, that keeps defects to itself. Only JSON can be
 * looked into. A service that answers in bytes, such as Boites, makes its calls
 * with `@shikanime-studio/std/rpc`.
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
 * The trace of the app that asks, for ours to say where it goes on. A page asks
 * too, but nobody keeps its traces, so they lead nowhere.
 */
function callerOf({ headers }: Request): Option.Option<Tracer.ExternalSpan> {
  if (headers.has("sec-fetch-site")) return Option.none();
  return Option.map(
    HttpTraceContext.w3c(Headers.fromInput(headers)),
    // Whether we show our own part is not for the other side to say.
    ({ traceId, spanId }) =>
      Tracer.externalSpan({ traceId, spanId, sampled: true }),
  );
}

/** Runs an answer as a part of what the app that asks is doing. */
const calledFrom =
  (request: Request) =>
  <A, E, R>(answer: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
    Option.match(callerOf(request), {
      onNone: () => answer,
      onSome: (caller) =>
        Effect.provideService(answer, Tracer.ParentSpan, caller),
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
  }).pipe(calledFrom(request));
  return toWebHandler(answer)(request);
}
