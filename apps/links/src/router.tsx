import { studioRouterOptions } from "@shikanime-studio/design/router";
import { PageFailed } from "@shikanime-studio/foundation/page-failed";
import { answerShell } from "@shikanime-studio/foundation/shell";
import {
  reportFailure,
  watchFailures,
} from "@shikanime-studio/telemetry/browser";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// Create a new router instance
export function getRouter() {
  watchFailures();
  const router = createRouter({
    routeTree,
    context: {},
    defaultErrorComponent: PageFailed,
    // The page that says so catches it, so the window never hears of it.
    defaultOnCatch: reportFailure,
    ...studioRouterOptions,
  });
  answerShell(router);
  return router;
}
