import type { AccessOptions } from "@shikanime-studio/foundation/access/token";
import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import type { SignedIn } from "@shikanime-studio/sdk/session";
import { NotAllowed } from "@shikanime-studio/foundation/access/contract";
import { accessOfCaller } from "@shikanime-studio/foundation/access/of-caller";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Sending } from "@shikanime-studio/transfert-sdk/sending";
import { Effect, Layer } from "effect";
import { TransfertRpcs, TransfertSilent } from "./contract";

export interface TransfertServerOptions extends AccessOptions {
  /** Who asks: `identity.layer` of Fade. */
  readonly identity: Layer.Layer<SignedIn>;
  /** Transfert, or a test's stand-in. */
  readonly sending: Layer.Layer<Sending>;
}

/** What any call can end with. A token is refused once it was taken back. */
const unanswered = {
  NotAuthorized: (_: NotAuthorized) => Effect.fail(new NotAllowed()),
  AppAway: (cause: AppAway) =>
    Effect.andThen(
      Effect.logError("Transfert gave no answer", cause),
      new TransfertSilent(),
    ),
};

const handlersOf = (options: TransfertServerOptions) =>
  TransfertRpcs.toLayer(
    Effect.gen(function* () {
      const sending = yield* Sending;
      const access = accessOfCaller(options, "transfert");
      return {
        check: () => Effect.asVoid(access),
        open: (transfer) =>
          Effect.flatMap(access, ({ token }) =>
            sending.open({ ...transfer, token }),
          ).pipe(Effect.catchTags(unanswered)),
        email: (link) =>
          Effect.flatMap(access, ({ token }) =>
            sending.email({ ...link, token }),
          ).pipe(Effect.catchTags(unanswered)),
        revoke: ({ id }) =>
          Effect.flatMap(access, ({ token }) =>
            sending.revoke({ id, token }),
          ).pipe(Effect.catchTags(unanswered)),
      };
    }),
  );

/** For the route `/rpc/transfert`. */
export const answerTransfert = (
  request: Request,
  options: TransfertServerOptions,
): Promise<Response> =>
  answerRpc(
    TransfertRpcs,
    Layer.merge(
      Layer.provide(handlersOf(options), options.sending),
      options.identity,
    ),
    request,
  );
