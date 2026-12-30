import type { Failure } from "../../lib/failures";
import type { FileItem } from "../../lib/photos/fs";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { Cause, Exit } from "effect";
import { useWhy } from "../../hooks/useWhy";
import { useWords } from "../../i18n/messages";
import { chooseAtom } from "../../lib/photos/chosen-atoms";
import { removeCopiesAtom } from "../../lib/photos/gallery-atoms";
import {
  openedProjectAtom,
  removeFromProjectAtom,
} from "../../lib/projects/project-atoms";

/**
 * Asks before photos are taken away: out of the project, or a copy out of the
 * browser. A file in a folder of the user is never Fade's to delete.
 */
export function RemovePhotos({
  files,
  isOpen,
  onClose,
}: {
  readonly files: readonly FileItem[];
  readonly isOpen: boolean;
  readonly onClose: () => void;
}) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const project = useAtomValue(openedProjectAtom);
  const choose = useAtomSet(chooseAtom);
  const asExit = { mode: "promiseExit" } as const;
  const [leaving, leave] = useAtom(removeFromProjectAtom, asExit);
  const [deleting, deleteCopies] = useAtom(removeCopiesAtom, asExit);
  const [first, second] = files;
  const isOne = second === undefined;
  const explained = () => {
    if (!project) return t("remove.copyWhy");
    return t(isOne ? "remove.oneWhy" : "remove.manyWhy");
  };
  return (
    <AlertDialog
      actionLabel={t("remove")}
      description={explained()}
      isActionLoading={leaving.waiting || deleting.waiting}
      isOpen={isOpen}
      onAction={async () => {
        const exit: Exit.Exit<unknown, Failure> = project
          ? await leave(files)
          : await deleteCopies(files);
        onClose();
        // The next one was not ticked.
        if (Exit.isSuccess(exit)) choose("none");
        else if (!Cause.hasInterruptsOnly(exit.cause)) {
          toast({ body: why(exit.cause, t("remove.failed")), type: "error" });
        }
      }}
      onOpenChange={(open) => (open ? null : onClose())}
      title={
        isOne
          ? t("remove.oneTitle", { name: first?.name ?? "" })
          : t("remove.manyTitle", { count: files.length })
      }
    />
  );
}
