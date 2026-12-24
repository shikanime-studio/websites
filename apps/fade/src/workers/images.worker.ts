import { serveImageWorker } from "@shikanime-studio/images/worker";
import { plugins } from "../lib/plugins";

// The codec and the GPU live here; the main thread keeps React.
serveImageWorker(plugins);
