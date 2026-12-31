/// <reference path="./virtual.d.ts" />
import type { AddedEffect } from "@shikanime-studio/images";
import type { Layer } from "effect";
import type { RpcClientError } from "effect/rpc";
import type { WorkerError } from "effect/workers";
import type { ActionDeclaration, ActionRequest, Changes } from "./added-action";
import { Cause, Duration, Effect, Schema } from "effect";
import { RpcClient } from "effect/rpc";
import { MostSource } from "./limits";
import { sealedProtocol } from "./seal";
import { EffectProblem, SealedRpcs } from "./sealed/contract";

export { EffectProblem } from "./sealed/contract";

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

type Worker = RpcClient.FromGroup<typeof SealedRpcs, WorkerGone>;
type Protocol = Layer.Layer<RpcClient.Protocol, WorkerError.WorkerError>;

/** Asks one worker for one thing. Whatever goes wrong there is a problem. */
const askFor = <A>(
  asked: (worker: Worker) => Effect.Effect<A, EffectProblem | WorkerGone>,
  protocol: Protocol,
): Effect.Effect<A, EffectProblem> =>
  RpcClient.make(SealedRpcs).pipe(
    Effect.flatMap(asked),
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

/** The effect that a worker makes of its TypeScript. */
export const askWorker = (
  source: string,
  protocol: Protocol,
): Effect.Effect<AddedEffect, EffectProblem> =>
  askFor((worker) => worker.compile({ source }), protocol);

/** What the action of this TypeScript says of itself. */
export const askToDescribe = (
  source: string,
  protocol: Protocol,
): Effect.Effect<ActionDeclaration, EffectProblem> =>
  askFor((worker) => worker.describe({ source }), protocol);

/** What the action of this TypeScript sets on each of these photos. */
export const askToAct = (
  source: string,
  request: ActionRequest,
  protocol: Protocol,
): Effect.Effect<Changes, EffectProblem> =>
  askFor((worker) => worker.act({ source, request }), protocol).pipe(
    Effect.filterOrFail(
      ({ length }) => length === request.photos.length,
      () => stopped("It did not answer for every photo"),
    ),
  );

/** A worker of its own for this text, unless that is too long to read. */
const sealedFor = Effect.fnUntraced(function* (
  source: string,
): Effect.fn.Return<Protocol, EffectProblem> {
  if (source.length > MostSource) {
    return yield* new EffectProblem({
      kind: "shape",
      message: `A plugin has at most ${MostSource} characters`,
    });
  }
  return sealedProtocol(yield* loadScript);
});

/** Makes an effect of its TypeScript, without ever running that in the page. */
export const compileEffect = (source: string) =>
  Effect.flatMap(sealedFor(source), (protocol) => askWorker(source, protocol));

/** What an action says of itself, read in the same seal. */
export const describeAction = (source: string) =>
  Effect.flatMap(sealedFor(source), (protocol) =>
    askToDescribe(source, protocol),
  );

/** Follows an action in the same seal. It changes nothing: Fade does that. */
export const runAction = (source: string, request: ActionRequest) =>
  Effect.flatMap(sealedFor(source), (protocol) =>
    askToAct(source, request, protocol),
  );
