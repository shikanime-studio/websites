import type { ProjectEntry } from "../../lib/projects/project-entries";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWords } from "../../i18n/messages";
import { renameProjectAtom } from "../../lib/projects/project-atoms";
import { useWhy } from "../useWhy";

/** Gives a project another name, and says so when it can't. */
export function useRenameProject({ id }: Pick<ProjectEntry, "id">) {
  const t = useWords();
  const why = useWhy();
  const rename = useAtomSet(renameProjectAtom, { mode: "promiseExit" });
  const toast = useToast();
  return async (name: string) => {
    const exit = await rename({ id, name });
    if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
      toast({
        body: why(exit.cause, t("project.renameFailed")),
        type: "error",
      });
    }
  };
}
