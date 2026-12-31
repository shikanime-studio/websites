import type { AccessOptions } from "@shikanime-studio/foundation/access/token";
import type { SignedIn } from "@shikanime-studio/sdk/session";
import type { Layer as LayerType } from "effect";
import { findAccess } from "@shikanime-studio/foundation/access/token";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Clock, Effect, Layer } from "effect";
import { AccountsAway, BoitesAccessRpcs, NotAllowed } from "./contract";

export interface BoitesAccessOptions extends AccessOptions {
  /** Who asks: `identity.layer` of Fade. */
  readonly identity: LayerType.Layer<SignedIn>;
}

const handlersOf = (options: BoitesAccessOptions) =>
  BoitesAccessRpcs.toLayer({
    access: () =>
      Effect.gen(function* () {
        const { id } = yield* CurrentUser;
        const found = yield* Effect.catch(
          findAccess(options, "files", id),
          (cause) =>
            Effect.andThen(
              Effect.logError("No access to Boites was given", cause),
              new AccountsAway(),
            ),
        );
        if (found === null) return yield* new NotAllowed();
        const { token, until, person } = found;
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
