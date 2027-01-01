import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { useCameraAtom } from "../../lib/camera/camera-atoms";
import { createProjectAtom, isCamera } from "../../lib/projects/project-atoms";
import { useWhy } from "../useWhy";

interface NewProject {
  /** Whether it takes the place of the photos on screen, which it is made of. */
  readonly isOfOpen?: boolean;
  readonly onMade?: (project: Project) => void;
}

/**
 * Makes a project of what was picked, called after it. Says so when it can't.
 */
export function useNewProject({ isOfOpen = false, onMade }: NewProject = {}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const [making, create] = useAtom(createProjectAtom, { mode: "promiseExit" });
  const connect = useAtomSet(useCameraAtom);
  const make = async (picked: Picked) => {
    const exit = await create({ name: picked.name, picked, isOfOpen });
    if (Exit.isSuccess(exit)) {
      if (isCamera(picked)) connect("on");
      onMade?.(exit.value);
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({ body: why(exit.cause, t("project.failed")), type: "error" });
    }
  };
  return { make, isMaking: making.waiting };
}
