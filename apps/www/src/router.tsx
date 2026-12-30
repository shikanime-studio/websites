import { studioRouterOptions } from "@shikanime-studio/design/router";
import {
  reportFailure,
  watchFailures,
} from "@shikanime-studio/telemetry/browser";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  watchFailures();
  return createRouter({
    routeTree,
    // The page that says so catches it, so the window never hears of it.
    defaultOnCatch: reportFailure,
    ...studioRouterOptions,
    // A page is a folder of the build, whose address ends in one.
    trailingSlash: "preserve",
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
