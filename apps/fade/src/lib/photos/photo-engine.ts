import { PhotoReader } from "@shikanime-studio/images/reader";
import { Layer } from "effect";
import { keepAlive, runtime } from "effect/reactivity/Atom";
import { engineAtom } from "../plugins/plugin-atoms";

/** The worker that reads photos: their thumbnails and the camera's data. */
export const photoReaderLayer = PhotoReader.layer(
  () =>
    new Worker(
      new URL("../../workers/photo-reader.worker.ts", import.meta.url),
      { type: "module" },
    ),
);

/**
 * The engine that the plugins brought, and what reads photos. Starts with the
 * first atom that needs it, and then stays, until another engine takes its
 * place. Runtimes share what they build of the same layer, so one more that has
 * the engine would keep the old worker when this is restarted.
 */
export const engineRuntime = keepAlive(
  runtime((get) => Layer.merge(get(engineAtom).layer, photoReaderLayer)),
);
