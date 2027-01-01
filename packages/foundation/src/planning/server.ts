import type { AppAway } from "@shikanime-studio/sdk/ask";
import type { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import type { SignedIn } from "@shikanime-studio/sdk/session";
import type { AccessOptions } from "../access/access-token";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Plans } from "@shikanime-studio/sorties-sdk/plans";
import { Effect, Layer } from "effect";
import { NotAllowed } from "../access/contract";
import { accessOfCaller } from "../access/of-caller";
import { PlanningRpcs, SortiesSilent } from "./contract";

export interface PlanningOptions extends AccessOptions {
  /** Who asks: `identity.layer` of the app. */
  readonly identity: Layer.Layer<SignedIn>;
  /** Sorties, or a test's stand-in. */
  readonly plans: Layer.Layer<Plans>;
}

/** What Sorties may end with. A token is refused once it was taken back. */
const unanswered = {
  NotAuthorized: (_: NotAuthorized) => Effect.fail(new NotAllowed()),
  AppAway: (cause: AppAway) =>
    Effect.andThen(
      Effect.logError("Sorties gave no answer", cause),
      new SortiesSilent(),
    ),
};

const handlersOf = (options: PlanningOptions) =>
  PlanningRpcs.toLayer(
    Effect.gen(function* () {
      const { plan } = yield* Plans;
      const access = accessOfCaller(options, "sorties-plan");
      return {
        check: () => Effect.asVoid(access),
        plan: (sortie) =>
          Effect.flatMap(access, ({ token }) => plan({ token, sortie })).pipe(
            Effect.catchTags(unanswered),
          ),
      };
    }),
  );

/** For the route `/rpc/plans`. */
export const answerPlanning = (
  request: Request,
  options: PlanningOptions,
): Promise<Response> =>
  answerRpc(
    PlanningRpcs,
    Layer.merge(
      Layer.provide(handlersOf(options), options.plans),
      options.identity,
    ),
    request,
  );
