// Import the generated route tree
import { studioRouterOptions } from "@shikanime-studio/design/router";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

// Create a new router instance
export function getRouter() {
  const router = createRouter({
    routeTree,
    context: {},
    ...studioRouterOptions,
  });

  return router;
}
