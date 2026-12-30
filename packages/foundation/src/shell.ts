import type { AnyRouter } from "@tanstack/react-router";
import { shellHeader } from "@shikanime-studio/offline/shell";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

/**
 * Whether the page began as a shell, which `StudioDocument` marks. Both sides
 * then agree on what was in it: nothing yet.
 */
export const isShell = createIsomorphicFn()
  .server(() => getRequestHeader(shellHeader) === "true")
  .client(() => "shell" in document.documentElement.dataset);

/**
 * Lets the worker of an app ask for its shell: only the root is made, without
 * a loader of any page, and the browser does the rest at whatever address the
 * shell was opened for.
 */
export const answerShell = createIsomorphicFn()
  .server((router: AnyRouter) => {
    if (isShell()) router.isShell = () => true;
  })
  .client((_router: AnyRouter) => {});
