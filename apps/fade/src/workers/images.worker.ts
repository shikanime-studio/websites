import { serveImageWorker } from "@shikanime-studio/images/worker";
import { plugins } from "../lib/plugins";

// The codec and the GPU live here; the main thread keeps React.
// `globalThis` is the DedicatedWorkerGlobalScope in a module worker.
serveImageWorker(
  globalThis as unknown as Parameters<typeof serveImageWorker>[0],
  plugins,
);
