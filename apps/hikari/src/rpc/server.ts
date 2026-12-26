import { Effect } from "effect";
import { fromWeb, HttpServerRequest } from "effect/http/HttpServerRequest";
import { toWeb } from "effect/http/HttpServerResponse";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { group } from "./contract";
import { handlersLayer } from "./handlers";

/** Answers one RPC request, whether it came over the network or from a loader. */
export const handleRpc = (request: Request): Promise<Response> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const handle = yield* RpcServer.toHttpEffect(group, {});
      return yield* handle;
    }).pipe(
      Effect.provide(handlersLayer),
      Effect.provideService(HttpServerRequest, fromWeb(request)),
      Effect.provide(RpcSerialization.layerJson),
      Effect.scoped,
      Effect.map(toWeb),
    ),
  );
