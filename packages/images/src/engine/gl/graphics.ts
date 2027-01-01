import type { Scope } from "effect";
import type { Graphics } from "../graphics";
import { Effect } from "effect";
import { NoGpu } from "../../errors";
import { createGlRoot } from "./root";

/** Drawing with WebGL, where a browser has no WebGPU. */

function throwIfLost(gl: WebGL2RenderingContext) {
  if (gl.isContextLost()) throw new Error("The GPU was lost");
}

/** The errors that WebGL holds, which it forgets once they are told. */
function takeErrors(gl: WebGL2RenderingContext): number[] {
  const error = gl.getError();
  const isLast = error === gl.NO_ERROR || gl.isContextLost();
  return isLast ? [] : [error, ...takeErrors(gl)];
}

const graphicsOf = (
  gl: WebGL2RenderingContext,
  canvas: OffscreenCanvas,
): Graphics => ({
  kind: "webgl",
  root: createGlRoot(gl),
  largestSide: Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)),
  async withErrors(filter, run) {
    takeErrors(gl);
    const running = (async () => run())();
    const errors = takeErrors(gl);
    const result = await running;
    throwIfLost(gl);
    const isFull = errors.includes(gl.OUT_OF_MEMORY);
    const isMeant = (filter === "out-of-memory") === isFull;
    const error =
      isMeant && errors.length > 0
        ? { message: `WebGL met error ${errors.join(", ")}` }
        : null;
    return { result, error };
  },
  async finished() {
    gl.finish();
    throwIfLost(gl);
  },
  lost: new Promise((resolve) =>
    canvas.addEventListener("webglcontextlost", resolve, { once: true }),
  ),
});

/** What is drawn for the screen leaves through the canvas of the context. */
function createContext() {
  if (typeof OffscreenCanvas === "undefined") return null;
  const canvas = new OffscreenCanvas(1, 1);
  const gl = canvas.getContext("webgl2", {
    ...{ alpha: true, antialias: false, depth: false },
    powerPreference: "high-performance",
  });
  // Pictures hold more than 256 levels, and light above white.
  return gl?.getExtension("EXT_color_buffer_float") ? { gl, canvas } : null;
}

/** WebGL, until the scope closes. */
export const requestGlGraphics: Effect.Effect<Graphics, NoGpu, Scope.Scope> =
  Effect.acquireRelease(
    Effect.suspend(() => {
      const context = createContext();
      return context ? Effect.succeed(context) : Effect.fail(new NoGpu());
    }),
    // It takes everything on the GPU with it.
    ({ gl }) =>
      Effect.sync(() => gl.getExtension("WEBGL_lose_context")?.loseContext()),
  ).pipe(Effect.map(({ gl, canvas }) => graphicsOf(gl, canvas)));
