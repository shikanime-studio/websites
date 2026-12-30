import type { DriveFolder } from "../../lib/projects/place";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useAtomValue } from "@effect/atom-react";
import { Root } from "@shikanime-studio/vfs/server";
import { useWords } from "../../i18n/messages";
import { connectedDriveAtom } from "../../lib/drive/drive-atoms";
import { FolderPicker } from "./FolderPicker";

interface DriveBrowserProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** Looks for a folder of the drive. */
export function DriveBrowser({ isOpen, onClose, onPick }: DriveBrowserProps) {
  const t = useWords();
  const drive = useAtomValue(connectedDriveAtom);
  return (
    <Dialog
      aria-label={t("add.drive")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {isOpen && drive && (
        <FolderPicker
          drive={drive}
          onClose={onClose}
          onPick={onPick}
          title={t("add.drive")}
          top={{ drive: Root, kind: drive.id, name: drive.name }}
        />
      )}
    </Dialog>
  );
}
