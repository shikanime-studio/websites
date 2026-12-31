import type { Project } from "../../lib/projects/projects";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { deleteProjectAtom } from "../../lib/projects/project-atoms";

/** Nobody else is in it, others are, or it is of someone else. */
export type Standing = "alone" | "owner" | "guest";

const words = {
  alone: { action: "project.delete", why: "project.deleteWhy" },
  owner: { action: "project.delete", why: "sharing.deleteBody" },
  guest: { action: "sharing.leave", why: "sharing.leaveBody" },
} as const;

interface AskProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onDone?: () => void;
  readonly project: Pick<Project, "id" | "name">;
  /** Whose it is. Who is only a guest leaves it. */
  readonly standing: Standing;
}

/** Asks before a project is deleted. */
export function DeleteProject({
  isOpen,
  onClose,
  onDone,
  project,
  standing,
}: AskProps) {
  const t = useWords();
  const why = useWhy();
  const [deleting, run] = useAtom(deleteProjectAtom, { mode: "promiseExit" });
  const toast = useToast();
  const { action, why: reason } = words[standing];
  return (
    <AlertDialog
      actionLabel={t(action)}
      description={t(reason)}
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
        if (Exit.isSuccess(exit)) onDone?.();
      }}
      onOpenChange={(open) => (open ? null : onClose())}
      title={t(
        standing === "guest" ? "sharing.leaveTitle" : "project.deleteTitle",
        {
          name: project.name,
        },
      )}
    />
  );
}
