import type { Project } from "../../lib/projects/projects";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { deleteProjectAtom } from "../../lib/projects/project-atoms";

interface AskProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly project: Project;
}

/** Asks before a project is deleted. */
export function DeleteProject({ isOpen, onClose, project }: AskProps) {
  const t = useWords();
  const why = useWhy();
  const [deleting, run] = useAtom(deleteProjectAtom, { mode: "promiseExit" });
  const toast = useToast();
  return (
    <AlertDialog
      actionLabel={t("project.delete")}
      description={t("project.deleteWhy")}
      isActionLoading={deleting.waiting}
      isOpen={isOpen}
      onAction={async () => {
        const exit = await run(project.id);
        if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
          toast({
            body: why(exit.cause, t("project.deleteFailed")),
            type: "error",
          });
        }
        onClose();
      }}
      onOpenChange={(open) => (open ? null : onClose())}
      title={t("project.deleteTitle", { name: project.name })}
    />
  );
}
