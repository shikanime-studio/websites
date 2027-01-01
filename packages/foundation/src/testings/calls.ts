import type { Route } from "@playwright/test";
import type { Rpc, RpcGroup } from "effect/rpc";
import { Buffer } from "node:buffer";
import { CurrentUser, SignedIn } from "@shikanime-studio/sdk/session";
import { Effect, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";

/** Not `answerRpc`, which asks Vite whether the devtools are on. */
export const answerCall = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    Rpc.ToHandler<Rpcs> | Rpc.Middleware<Rpcs> | Rpc.ServicesServer<Rpcs>
  >,
  request: Request,
  serialization = RpcSerialization.layerJson,
): Promise<Response> =>
  toWebHandler(
    Effect.gen(function* () {
      const services = yield* Layer.build(Layer.merge(handlers, serialization));
      const answer = yield* Effect.provide(
        RpcServer.toHttpEffect(group),
        services,
      );
      return yield* answer;
    }),
  )(request);

const signedIn = Layer.succeed(SignedIn, (call) =>
  Effect.provideService(call, CurrentUser, {
    ...{ id: "me", name: "Me", email: "me@example.com", image: null },
  }),
);

/** Answers what a page of an app asks its server, for someone who is signed in. */
export async function fulfillSignedIn<Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  handlers: Layer.Layer<
    | Exclude<Rpc.Middleware<Rpcs>, SignedIn>
    | Rpc.ServicesServer<Rpcs>
    | Rpc.ToHandler<Rpcs>
  >,
  route: Route,
): Promise<void> {
  const request = route.request();
  const answer = await answerCall(
    group,
    Layer.merge(handlers, signedIn),
    new Request(request.url(), {
      method: request.method(),
      headers: request.headers(),
      body: new Uint8Array(request.postDataBuffer() ?? []),
    }),
  );
  await route.fulfill({
    status: answer.status,
    headers: Object.fromEntries(answer.headers),
    body: Buffer.from(await answer.arrayBuffer()),
  });
}
