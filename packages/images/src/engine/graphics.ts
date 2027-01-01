import type { Scope } from "effect";
import type { TgpuRoot } from "typegpu";
import type { GraphicsKind } from "./graphics-kind";
import { Effect } from "effect";
import tgpu from "typegpu";
import { NoGpu } from "../errors";
import { requestGlGraphics } from "./gl/graphics";

/** Getting a GPU to draw with. */

/** What one drawing was, and the first error that the GPU met on the way. */
export interface Attempted<A> {
  readonly result: A;
  readonly error: { readonly message: string } | null;
}

export interface Graphics {
  readonly kind: GraphicsKind;
  readonly root: TgpuRoot;
  /** The most pixels along a side of a texture. */
  readonly largestSide: number;
  /**
   * Runs work, and tells of an error of this kind. `run` must do all its GPU
   * work before it first waits, so that two photos never read each other's
   * errors.
   */
  readonly withErrors: <A>(
    filter: GPUErrorFilter,
    run: () => A | Promise<A>,
  ) => Promise<Attempted<A>>;
  /** Waits for all that was asked of the GPU. */
  readonly finished: () => Promise<void>;
  /** Once the GPU is gone. */
  readonly lost: Promise<unknown>;
}

/** Waits for all that was asked of the GPU. An effect can be the end of it. */
function createFinished(device: GPUDevice) {
  let isLost = false;
  void device.lost.then(() => {
    isLost = true;
  });
  return async () => {
    await device.queue.onSubmittedWorkDone();
    // A GPU that is lost has nothing left to do either.
    await new Promise((resolve) => setTimeout(resolve));
    if (isLost) throw new Error("The GPU was lost");
  };
}

/** Draws with a device of WebGPU. */
export const graphicsOf = (device: GPUDevice): Graphics => ({
  kind: "webgpu",
  root: tgpu.initFromDevice({ device }),
  largestSide: device.limits.maxTextureDimension2D,
  async withErrors(filter, run) {
    device.pushErrorScope(filter);
    // As a promise, also when it throws, so that the scope always ends.
    const running = (async () => run())();
    const failing = device.popErrorScope();
    const [result, error] = await Promise.all([running, failing]);
    return { result, error };
  },
  finished: createFinished(device),
  lost: device.lost,
});

/** The best GPU that WebGPU offers, until the scope closes. */
const requestDevice: Effect.Effect<GPUDevice, NoGpu, Scope.Scope> =
  Effect.acquireRelease(
    Effect.gen(function* () {
      if (typeof navigator === "undefined" || !navigator.gpu) {
        return yield* new NoGpu();
      }
      const adapter = yield* Effect.tryPromise({
        try: () => navigator.gpu.requestAdapter(),
        catch: () => new NoGpu({ isRefused: true }),
      });
      if (!adapter) return yield* new NoGpu({ isRefused: true });
      // The defaults are lower than what medium format photos need.
      const {
        maxTextureDimension2D,
        maxBufferSize,
        maxStorageBufferBindingSize,
      } = adapter.limits;
      return yield* Effect.tryPromise({
        try: () =>
          adapter.requestDevice({
            requiredLimits: {
              maxTextureDimension2D,
              maxBufferSize,
              maxStorageBufferBindingSize,
            },
          }),
        catch: () => new NoGpu({ isRefused: true }),
      });
    }),
    (device) => Effect.sync(() => device.destroy()),
  );

/**
 * What this browser draws with, until the scope closes. Without WebGPU that is
 * WebGL, and without either it says what became of WebGPU.
 */
export const requestGraphics: Effect.Effect<Graphics, NoGpu, Scope.Scope> =
  requestDevice.pipe(
    Effect.map(graphicsOf),
    Effect.catchTag("NoGpu", (error) =>
      Effect.mapError(requestGlGraphics, () => error),
    ),
  );
