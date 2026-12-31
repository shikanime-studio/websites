import { serveImageWorker } from "@shikanime-studio/images/worker";
import { plugins } from "../lib/plugins/plugins";

// The codec and the GPU live here; the main thread keeps React.
serveImageWorker(plugins, {
  spawnEncoder: () =>
    new Worker(new URL("./picture-encoder.worker.ts", import.meta.url), {
      type: "module",
    }),
});
