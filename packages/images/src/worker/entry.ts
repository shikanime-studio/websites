import type { Frame, RenderPlugin } from "../engine";
import type { ImageWorkerRequest, WorkerScope } from "./protocol";
import { builtinPlugins } from "../engine";
import { createDarkroom } from "./darkroom";
import { handleImageRequest } from "./handler";
import { createWorkspace } from "./workspace";

/**
 * Wire a DedicatedWorkerGlobalScope to the handler. The app's worker file is
 * then a single call: `serveImageWorker(self)`. An app with effects of its own
 * passes the list to draw with.
 */
export function serveImageWorker(
  scope: WorkerScope,
  plugins: readonly RenderPlugin[] = builtinPlugins,
): void {
  const services = {
    workspace: createWorkspace(),
    darkroom: createDarkroom(plugins),
  };
  scope.addEventListener("message", (event: MessageEvent) => {
    const request = event.data as ImageWorkerRequest;
    void handleImageRequest(request, services)
      .then((output) => {
        // A frame is moved to the page, not copied.
        const transfer =
          request.kind === "render" ? [(output as Frame).bitmap] : [];
        scope.postMessage(
          { id: request.id, kind: request.kind, ok: true, output },
          transfer,
        );
      })
      .catch((error: unknown) => {
        scope.postMessage({
          id: request.id,
          kind: request.kind,
          ok: false,
          error: error instanceof Error ? error.message : "image task failed",
        });
      });
  });
}
