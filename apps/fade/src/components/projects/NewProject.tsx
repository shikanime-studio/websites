import type { Picked } from "../../lib/projects/project-atoms";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useWords } from "../../i18n/messages";
import { NewProjectForm } from "./NewProjectForm";

/** Asks for a name and photos, and opens the project that they make. */
export function NewProject({
  isOpen,
  onClose,
  picked,
}: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** What is in it from the start. */
  readonly picked?: Picked | undefined;
}) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("project.new")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
      purpose="form"
      width={520}
    >
      {isOpen && <NewProjectForm first={picked} onClose={onClose} />}
    </Dialog>
  );
}
