import type { Duration, Scope } from "effect";
import type { Rpc, RpcGroup } from "effect/rpc";
import type { WorkerRunner } from "effect/workers";
import { BrowserWorker, BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Layer, RcRef, Schema } from "effect";
import { RpcClient, RpcClientError, RpcServer } from "effect/rpc";
import { usualRest } from "./usual";

/**
 * A small service in a web worker of its own: one job, one contract, and nothing
 * shared with others. It is there from the first call until nobody asked for a
 * while. One that breaks takes only its own calls with it, and the next call
 * gets a new one.
 */

/** The worker is gone or never started, rather than what it was asked for. */
export class ServiceLost extends Schema.TaggedError<ServiceLost>()(
  "ServiceLost",
  { message: Schema.String },
) {}

/** How the page keeps a service. */
export interface Options {
  /** Starts a worker that answers with `layer` for the same contract. */
  readonly spawn: () => Worker | MessagePort;
  /** How long it stays with nothing to do: `usualRest` unless it is said. */
  readonly rest?: Duration.Input;
  /**
   * How many questions it is given at once. One unless it is said: that is all
   * that a phone has room for.
   */
  readonly atOnce?: number;
}

/** A worker with a client for it, for as long as the scope is open. */
const started = Effect.fnUntraced(function* <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  { spawn, atOnce = 1 }: Pick<Options, "spawn" | "atOnce">,
) {
  const protocol = yield* Layer.build(
    RpcClient.layerProtocolWorker({ size: 1, concurrency: atOnce }).pipe(
      Layer.provide(BrowserWorker.layer(spawn)),
    ),
  );
  return yield* Effect.provide(RpcClient.make(group), protocol);
});

type Gone = RpcClientError.RpcClientError;
type Client<Rpcs extends Rpc.Any> = RpcClient.RpcClient<Rpcs, Gone>;

const isGone = (error: unknown): error is Gone =>
  error instanceof RpcClientError.RpcClientError;

/** Asks a service, whether its worker is there already or not. */
export type Ask<Rpcs extends Rpc.Any> = <A, E>(
  question: (service: Client<Rpcs>) => Effect.Effect<A, E | Gone>,
) => Effect.Effect<A, Exclude<E, Gone> | ServiceLost>;

/** The page's side: what asks the service of this contract. */
export const connect = Effect.fnUntraced(function* <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  { rest = usualRest, ...options }: Options,
): Effect.fn.Return<
  Ask<Rpcs>,
  never,
  Scope.Scope | Rpc.MiddlewareClient<Rpcs>
> {
  const workers = yield* RcRef.make({
    idleTimeToLive: rest,
    acquire: started(group, options),
  });
  const lost = ({ message }: Error) =>
    Effect.andThen(
      RcRef.invalidate(workers),
      Effect.fail(new ServiceLost({ message })),
    );
  const worker = Effect.catch(RcRef.get(workers), lost);
  return <A, E>(
    question: (service: Client<Rpcs>) => Effect.Effect<A, E | Gone>,
  ) =>
    worker.pipe(
      Effect.flatMap((service) =>
        Effect.catchIf(question(service), isGone, lost),
      ),
      Effect.scoped,
    );
});

/** The worker's side: answers this contract, with the handlers it is given. */
export const layer = <Rpcs extends Rpc.Any>(
  group: RpcGroup.RpcGroup<Rpcs>,
  runner: Layer.Layer<WorkerRunner.WorkerRunnerPlatform> = BrowserWorkerRunner.layer,
) =>
  RpcServer.layer(group).pipe(
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
  );
