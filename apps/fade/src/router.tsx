// Import the generated route tree
import { PageFailed } from "@shikanime-studio/app/page-failed";
import { answerShell } from "@shikanime-studio/app/shell";
import { studioRouterOptions } from "@shikanime-studio/design/router";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// Create a new router instance
export function getRouter() {
  const router = createRouter({
    routeTree,
    context: {},
    defaultErrorComponent: PageFailed,
    ...studioRouterOptions,
  });
  answerShell(router);
  return router;
}
