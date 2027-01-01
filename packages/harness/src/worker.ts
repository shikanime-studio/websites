import type { AnyMessage } from "@agentclientprotocol/sdk/unstable";
import type { Layer as Layers } from "effect";
import type { WorkerRunner } from "effect/workers";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Effect, FiberSet, Layer, Stream } from "effect";
import { think } from "./internal/think";
import { ThinkingRpcs } from "./internal/worker-rpcs";

/**
 * The web worker that thinks for a page: it asks the provider and goes round by
 * round, while the page stays free for the photo. The tools stay in the page,
 * which this reaches as an MCP server.
 */

const handlers = ThinkingRpcs.toLayer(
  Effect.sync(() => {
    const toHarness = new TransformStream<AnyMessage, AnyMessage>();
    const writer = toHarness.writable.getWriter();
    return {
      tell: ({ message }) => Effect.promise(() => writer.write(message)),
      listen: ({ model, ...options }) =>
        Stream.unwrap(
          Effect.gen(function* () {
            const run = yield* FiberSet.makeRuntimePromise();
            const toApp = new TransformStream<AnyMessage, AnyMessage>();
            const { readable } = toHarness;
            think(model, options, { readable, writable: toApp.writable }, run);
            return Stream.fromReadableStream({
              evaluate: () => toApp.readable,
              onError: (cause) => cause,
            }).pipe(Stream.orDie);
          }),
        ),
    };
  }),
);

/** Answers the page that started this worker, for one conversation. */
export const layer = (
  runner?: Layers.Layer<WorkerRunner.WorkerRunnerPlatform>,
) => WorkerService.layer(ThinkingRpcs, runner).pipe(Layer.provide(handlers));
