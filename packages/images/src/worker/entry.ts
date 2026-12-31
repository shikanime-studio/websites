import type { WorkerRunner } from "effect/workers";
import type { RenderPlugin } from "../engine";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { builtinPlugins } from "../engine";
import { Gpu } from "./bench";
import { ImageRpcs } from "./contract";
import { Darkroom } from "./darkroom";
import { handlersLayer } from "./handlers";
import { Workspace } from "./workspace";

/** Answers requests, with the services of a real browser. */
export const serverLayer = (
  plugins: readonly RenderPlugin[],
  runner: Layer.Layer<WorkerRunner.WorkerRunnerPlatform>,
) =>
  RpcServer.layer(ImageRpcs).pipe(
    Layer.provide(handlersLayer),
    Layer.provide([Darkroom.layer, Workspace.layer]),
    Layer.provide(Gpu.layer(plugins)),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
  );

/**
 * Turn this worker into an image worker. The app's worker file is then a single
 * call. An app with effects of its own passes the list to draw with.
 */
export function serveImageWorker(
  plugins: readonly RenderPlugin[] = builtinPlugins,
): void {
  Effect.runFork(Layer.launch(serverLayer(plugins, BrowserWorkerRunner.layer)));
}
