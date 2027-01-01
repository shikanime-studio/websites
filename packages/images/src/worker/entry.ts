import type { WorkerRunner } from "effect/workers";
import type { RenderPlugin } from "../engine";
import type { CopyOptions, PictureLimits } from "../usual";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Layer } from "effect";
import { RpcServer } from "effect/rpc";
import { pictureEncoderLayer } from "../encoder";
import { builtinPlugins } from "../engine";
import { Gpu } from "./bench";
import { ImageRpcs } from "./contract";
import { Darkroom } from "./darkroom";
import { handlersLayer } from "./handlers";
import { Workspace } from "./workspace";

/** What an app can add to the worker. */
export interface ServeOptions {
  /** Starts a worker for the formats that take long to write. */
  readonly spawnEncoder?: (() => Worker) | undefined;
  /** Pictures that are kept on the GPU, for what the device has room for. */
  readonly pictures?: PictureLimits | undefined;
  readonly copies?: CopyOptions | undefined;
}

/** Answers requests, with the services of a real browser. */
export const serverLayer = (
  plugins: readonly RenderPlugin[],
  runner: Layer.Layer<WorkerRunner.WorkerRunnerPlatform>,
  { spawnEncoder: spawn, pictures, copies }: ServeOptions = {},
) =>
  RpcServer.layer(ImageRpcs).pipe(
    Layer.provide(handlersLayer),
    Layer.provide([Darkroom.layer, Workspace.layer(copies)]),
    Layer.provide(Gpu.layer(plugins, pictures)),
    Layer.provide(RpcServer.layerProtocolWorkerRunner),
    Layer.provide(runner),
    // Without one, this worker writes them itself.
    Layer.provide(spawn ? pictureEncoderLayer({ spawn }) : Layer.empty),
  );

/**
 * Turn this worker into an image worker. The app's worker file is then a single
 * call. An app with effects of its own passes the list to draw with.
 */
export function serveImageWorker(
  plugins: readonly RenderPlugin[] = builtinPlugins,
  options?: ServeOptions,
): void {
  const server = serverLayer(plugins, BrowserWorkerRunner.layer, options);
  Effect.runFork(Layer.launch(server));
}
