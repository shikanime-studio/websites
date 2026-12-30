/// <reference path="./virtual.d.ts" />
import type { AddedEffect } from "@shikanime-studio/images";
import type { Layer } from "effect";
import type { RpcClientError } from "effect/rpc";
import type { WorkerError } from "effect/workers";
import { Cause, Duration, Effect, Schema } from "effect";
import { RpcClient } from "effect/rpc";
import { sealedProtocol } from "./seal";
import { EffectProblem, SealedRpcs } from "./sealed/contract";

export { EffectProblem } from "./sealed/contract";

/** Longer than anyone writes, and short enough to be read in a moment. */
export const MostSource = 100_000;

/** The worker takes this long to start on a slow phone, and then some. */
const Patience = Duration.seconds(20);

const loadScript = Effect.tryPromise({
  try: async () => (await import("virtual:sealed-effects")).default,
  catch: () =>
    new EffectProblem({
      kind: "unavailable",
      message: "What makes effects could not be loaded",
    }),
});

type WorkerGone = RpcClientError.RpcClientError | WorkerError.WorkerError;

const stopped = (message: string) =>
  new EffectProblem({ kind: "failed", message });

/**
 * Whatever a worker did, as a problem. It may also have sent what is not in the
 * contract, or a failure without a reason.
 */
function problemIn(cause: Cause.Cause<EffectProblem | WorkerGone>) {
  const error = Cause.squash(cause);
  if (error instanceof EffectProblem) return error;
  return Schema.isSchemaError(error)
    ? new EffectProblem({ kind: "shape", message: error.message })
    : stopped(error instanceof Error ? error.message : String(error));
}

/** Asks one worker for one effect. Whatever goes wrong there is a problem. */
export const askWorker = (
  source: string,
  protocol: Layer.Layer<RpcClient.Protocol, WorkerError.WorkerError>,
): Effect.Effect<AddedEffect, EffectProblem> =>
  RpcClient.make(SealedRpcs).pipe(
    Effect.flatMap((worker) => worker.compile({ source })),
    Effect.scoped,
    Effect.provide(protocol),
    Effect.catchCause((cause) => Effect.fail(problemIn(cause))),
    Effect.timeoutOrElse({
      duration: Patience,
      orElse: () =>
        Effect.fail(
          new EffectProblem({
            kind: "slow",
            message: "It did not end in time",
          }),
        ),
    }),
  );

/** Makes an effect of its TypeScript, without ever running that in the page. */
export const compileEffect = Effect.fnUntraced(function* (
  source: string,
): Effect.fn.Return<AddedEffect, EffectProblem> {
  if (source.length > MostSource) {
    return yield* new EffectProblem({
      kind: "shape",
      message: `An effect has at most ${MostSource} characters`,
    });
  }
  return yield* askWorker(source, sealedProtocol(yield* loadScript));
});
