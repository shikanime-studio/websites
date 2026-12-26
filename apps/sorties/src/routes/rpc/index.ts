import { createFileRoute } from "@tanstack/react-router";
import { Effect, Layer } from "effect";
import { fromWeb, HttpServerRequest } from "effect/http/HttpServerRequest";
import { toWeb } from "effect/http/HttpServerResponse";
import { RpcSerialization, RpcServer } from "effect/rpc";
import { createAuth } from "../../lib/auth";
import { googleCalendar } from "../../lib/calendar";
import { GOOGLE_API } from "../../lib/config";
import { createD1Database } from "../../lib/db";
import { group } from "../../rpc/contract";
import { Database } from "../../rpc/database";
import { handlersLayer } from "../../rpc/handlers";

/** The access token of a linked account, which better-auth renews when it is old. */
const tokenOf = async (account: { id: string; userId: string }) => {
  const auth = createAuth(createD1Database());
  const { accessToken } = await auth.api.getAccessToken({
    body: { accountId: account.id, userId: account.userId },
  });
  return accessToken;
};

const services = Layer.mergeAll(
  googleCalendar({ api: GOOGLE_API, tokenOf }),
  Layer.sync(Database, () => createD1Database()),
);

export const Route = createFileRoute("/rpc/")({
  server: {
    handlers: {
      POST: ({ request }) =>
        Effect.runPromise(
          Effect.gen(function* () {
            const handle = yield* RpcServer.toHttpEffect(group, {});
            return yield* handle;
          }).pipe(
            Effect.provide(handlersLayer.pipe(Layer.provideMerge(services))),
            Effect.provideService(HttpServerRequest, fromWeb(request)),
            Effect.provide(RpcSerialization.layerJson),
            Effect.scoped,
            Effect.map(toWeb),
          ),
        ),
    },
  },
});
