import type { Duration } from "effect";
import type { Rpc, RpcGroup } from "effect/rpc";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import { Effect, identity, Layer, Schema } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { RpcClient, RpcSerialization } from "effect/rpc";
import { hearingClient } from "./hearing-client";

/** The other app took too long, or said what is not in its contract. */
export class AppAway extends Schema.TaggedError<AppAway>()("AppAway", {
  cause: Schema.Defect(),
}) {}

export interface AskedApp {
  /** Where the app answers this group of calls. */
  readonly url: string;
  /**
   * What Accounts gave for it, which says who asks and what they allowed. What
   * is public needs none, and neither does a page for its own server, which
   * knows it by its cookies.
   */
  readonly token?: string | undefined;
  readonly within: Duration.Input;
}

/**
 * How the server of one app asks another, in the name of who allowed it. A
 * Worker has nothing of it left after the request that it was for.
 */
export const askApp = <Rpcs extends Rpc.Any, A, E>(
  group: RpcGroup.RpcGroup<Rpcs>,
  { url, token, within }: AskedApp,
  use: (
    app: RpcClient.RpcClient<Rpcs, RpcClientError>,
  ) => Effect.Effect<A, E, Rpc.ServicesClient<Rpcs>>,
) =>
  RpcClient.make(group).pipe(
    Effect.flatMap(use),
    Effect.scoped,
    Effect.provide(
      RpcClient.layerProtocolHttp({
        url,
        transformClient: HttpClient.mapRequest(
          token === undefined ? identity : HttpClientRequest.bearerToken(token),
        ),
      }).pipe(Layer.provide([hearingClient, RpcSerialization.layerJson])),
    ),
    // What does not fit the contract comes as a defect.
    Effect.catchDefect((cause) => Effect.fail(new AppAway({ cause }))),
    Effect.timeoutOrElse({
      duration: within,
      orElse: () => Effect.fail(new AppAway({ cause: "It took too long" })),
    }),
  );
