import type { ProjectEntry } from "../../lib/projects/project-entries";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { openProjectAtom } from "../../lib/projects/project-atoms";
import { firstPageOf } from "../../lib/workspace/workspaces";
import { useWhy } from "../useWhy";

type Named = Pick<ProjectEntry, "id" | "name">;

/** Opens any project in the Library, and says so when it can't. Run it in a click. */
export function useOpenProjects() {
  const t = useWords();
  const why = useWhy();
  const [{ waiting: isOpening }, run] = useAtom(openProjectAtom, {
    mode: "promiseExit",
  });
  const navigate = useNavigate();
  const toast = useToast();
  const open = async ({ id, name }: Named) => {
    const exit = await run(id);
    if (Exit.isSuccess(exit)) {
      void navigate(firstPageOf(exit.value.id));
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: why(exit.cause, t("project.openFailed", { name })),
        type: "error",
      });
    }
  };
  return { open, isOpening };
}

/** Opens this project. */
export function useOpenProject(project: Named) {
  const { open, isOpening } = useOpenProjects();
  return { open: () => open(project), isOpening };
}
