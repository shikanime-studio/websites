import type { PhotoEngine } from "@shikanime-studio/images/worker";
import { createPhotoEngine } from "@shikanime-studio/images/worker";

let engine: PhotoEngine | null = null;

/** The one worker that reads, draws and edits photos. Browser only. */
export function photoEngine(): PhotoEngine {
  engine ??= createPhotoEngine(
    new Worker(new URL("../workers/images.worker.ts", import.meta.url), {
      type: "module",
    }),
  );
  return engine;
}
