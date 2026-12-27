import { PhotoEngine } from "@shikanime-studio/images/worker";
import { keepAlive, runtime } from "effect/reactivity/Atom";

/** The one worker that reads, draws and edits photos. Browser only. */
export const photoEngineLayer = PhotoEngine.layer(
  () =>
    new Worker(new URL("../../workers/images.worker.ts", import.meta.url), {
      type: "module",
    }),
);

/** Starts with the first atom that needs it, and then stays. */
export const engineRuntime = keepAlive(runtime(photoEngineLayer));
