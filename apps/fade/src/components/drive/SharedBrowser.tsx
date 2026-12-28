import type { DriveFolder } from "../../lib/projects/place";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useWords } from "../../i18n/messages";
import { SharedProjects } from "./SharedProjects";

interface SharedBrowserProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** Looks for photos in the projects that someone shares with others. */
export function SharedBrowser({ isOpen, onClose, onPick }: SharedBrowserProps) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("add.shared")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {isOpen && <SharedProjects onClose={onClose} onPick={onPick} />}
    </Dialog>
  );
}
