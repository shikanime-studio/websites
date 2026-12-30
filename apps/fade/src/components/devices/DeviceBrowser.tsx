import type { DriveFolder } from "../../lib/projects/place";
import { Dialog } from "@astryxdesign/core/Dialog";
import { useWords } from "../../i18n/messages";
import { DevicePicker } from "./DevicePicker";

interface DeviceBrowserProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onPick: (folder: DriveFolder) => Promise<void>;
}

/** Looks for photos on the other devices of the person. */
export function DeviceBrowser({ isOpen, onClose, onPick }: DeviceBrowserProps) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("add.device")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
    >
      {isOpen && <DevicePicker onClose={onClose} onPick={onPick} />}
    </Dialog>
  );
}
