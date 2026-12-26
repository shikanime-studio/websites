import { studioRouterOptions } from "@shikanime-studio/design/router";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  const router = createRouter({
    routeTree,
    context: {},
    ...studioRouterOptions,
  });

  return router;
}
