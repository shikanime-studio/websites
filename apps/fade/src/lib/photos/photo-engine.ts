import { PhotoReader } from "@shikanime-studio/images/reader";
import { PhotoEngine } from "@shikanime-studio/images/worker";
import { Layer } from "effect";
import { keepAlive, runtime } from "effect/reactivity/Atom";

/**
 * The one worker that draws and edits photos. Browser only. Runtimes share what
 * they build of the same layer, so one more that has it would keep the old
 * worker when `engineRuntime` is restarted.
 */
export const photoEngineLayer = PhotoEngine.layer(
  () =>
    new Worker(new URL("../../workers/images.worker.ts", import.meta.url), {
      type: "module",
    }),
);

/** The worker that reads photos: their thumbnails and the camera's data. */
export const photoReaderLayer = PhotoReader.layer(
  () =>
    new Worker(
      new URL("../../workers/photo-reader.worker.ts", import.meta.url),
      { type: "module" },
    ),
);

/** Starts with the first atom that needs it, and then stays. */
export const engineRuntime = keepAlive(
  runtime(Layer.merge(photoEngineLayer, photoReaderLayer)),
);
