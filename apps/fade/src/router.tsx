import { studioRouterOptions } from "@shikanime-studio/design/router";
// Import the generated route tree
import { PageFailed } from "@shikanime-studio/foundation/page-failed";
import { answerShell } from "@shikanime-studio/foundation/shell";
import {
  reportFailure,
  watchFailures,
} from "@shikanime-studio/telemetry/browser";
import { createRouter } from "@tanstack/react-router";
import { recorder } from "./lib/troubleshooting/recorder";
import { uncaught } from "./lib/troubleshooting/trouble";
import { routeTree } from "./routeTree.gen";

// Create a new router instance
export function getRouter() {
  watchFailures();
  const router = createRouter({
    routeTree,
    context: {},
    defaultErrorComponent: PageFailed,
    // The page that says so catches it, so the window never hears of it.
    defaultOnCatch: (error) => {
      reportFailure(error);
      recorder().note({
        ...{ _tag: "trouble", trouble: uncaught(error, Date.now()) },
      });
    },
    ...studioRouterOptions,
  });
  answerShell(router);
  return router;
}
