import type { SignedIn } from "@shikanime-studio/sdk/session";
import type { Layer as LayerType } from "effect";
import type { AccessOptions } from "../access/access-token";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Clock, Effect, Layer } from "effect";
import { accessOfCaller } from "../access/of-caller";
import { BoitesAccessRpcs } from "./contract";

export interface BoitesAccessOptions extends AccessOptions {
  /** Who asks: `identity.layer` of the app. */
  readonly identity: LayerType.Layer<SignedIn>;
}

const handlersOf = (options: BoitesAccessOptions) =>
  BoitesAccessRpcs.toLayer({
    access: () =>
      Effect.gen(function* () {
        const { token, until, person } = yield* accessOfCaller(
          options,
          "files",
        );
        // A device's clock can be wrong, so it is told how long and not when.
        const now = yield* Clock.currentTimeMillis;
        return { token, person, lasts: (until ?? now) - now };
      }),
  });

/** For the route `/rpc/boites`. */
export const answerBoitesAccess = (
  request: Request,
  options: BoitesAccessOptions,
): Promise<Response> =>
  answerRpc(
    BoitesAccessRpcs,
    Layer.merge(handlersOf(options), options.identity),
    request,
  );
