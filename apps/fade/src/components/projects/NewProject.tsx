import type { Picked } from "../../lib/projects/project-atoms";
import type { Project } from "../../lib/projects/projects";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useWords } from "../../i18n/messages";
import { NewProjectForm } from "./NewProjectForm";

/**
 * Asks for a name and photos, and makes a project of them. Whoever asks stays
 * where they are.
 */
export function NewProject({
  isOpen,
  isOfOpen = false,
  onClose,
  onMade,
  picked,
}: {
  readonly isOpen: boolean;
  /** Whether it takes the place of the photos on screen. */
  readonly isOfOpen?: boolean;
  readonly onClose: () => void;
  readonly onMade?: (project: Project) => void;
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
      {isOpen && (
        <NewProjectForm
          first={picked}
          isOfOpen={isOfOpen}
          onClose={onClose}
          onMade={(project) => {
            onClose();
            onMade?.(project);
          }}
        />
      )}
    </Dialog>
  );
}
