import type { Project } from "../../lib/projects/projects";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { openProjectAtom } from "../../lib/projects/project-atoms";
import { firstPlaceOf } from "../../lib/projects/projects";
import { useWhy } from "../useWhy";

/** Opens a project, and says so when it can't. Run it in a click. */
export function useOpenProject({ id, name }: Pick<Project, "id" | "name">) {
  const t = useWords();
  const why = useWhy();
  const [{ waiting: isOpening }, run] = useAtom(openProjectAtom, {
    mode: "promiseExit",
  });
  const navigate = useNavigate();
  const toast = useToast();
  const open = async () => {
    const exit = await run(id);
    if (Exit.isSuccess(exit)) {
      void navigate({
        ...{ to: "/", search: { workspace: firstPlaceOf(exit.value) } },
      });
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: why(exit.cause, t("project.openFailed", { name })),
        type: "error",
      });
    }
  };
  return { open, isOpening };
}
