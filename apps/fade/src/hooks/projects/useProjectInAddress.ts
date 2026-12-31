import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomSuspense, useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { useEffect, useEffectEvent } from "react";
import { openProjectAtom } from "../../lib/projects/project-atoms";
import { projectIdOf } from "../../lib/projects/project-place";
import { currentPlaceAtom, rememberedFolderAtom } from "../../lib/ui-atoms";
import { firstPageOf } from "../../lib/workspace/workspaces";
import { useWhy } from "../useWhy";

export type Standing =
  | { readonly _tag: "here" }
  | { readonly _tag: "opening" }
  /** The address says no project, and nothing is open. */
  | { readonly _tag: "nothing" }
  /** The address says no project, and this one is open. */
  | { readonly _tag: "elsewhere"; readonly project: string };

/**
 * Opens the project that the address says, when it is not the one that is open:
 * after going back, or for an address that was typed.
 */
export function useProjectInAddress(asked: string | undefined): Standing {
  // What the page was loaded with opens by itself, and may want to ask first.
  useAtomSuspense(rememberedFolderAtom);
  const current = useAtomValue(currentPlaceAtom);
  const project = projectIdOf(current);
  const run = useAtomSet(openProjectAtom, { mode: "promiseExit" });
  const navigate = useNavigate();
  const toast = useToast();
  const why = useWhy();

  // Only for a new address: a project that is opened by a press gets its own.
  const open = useEffectEvent(async (id: string) => {
    if (id === project) return;
    const exit = await run(id);
    if (Exit.isSuccess(exit)) {
      // It has another id here than the one that others know it by.
      if (exit.value.id !== id) {
        void navigate({ ...firstPageOf(exit.value.id), replace: true });
      }
      return;
    }
    if (Cause.hasInterruptsOnly(exit.cause)) return;
    toast({ body: why(exit.cause), type: "error" });
    void navigate({ to: "/", replace: true });
  });
  useEffect(() => {
    if (asked !== undefined) void open(asked);
  }, [asked]);

  if (asked !== undefined) {
    return { _tag: asked === project ? "here" : "opening" };
  }
  if (current === null) return { _tag: "nothing" };
  return project === undefined
    ? { _tag: "here" }
    : { _tag: "elsewhere", project };
}
