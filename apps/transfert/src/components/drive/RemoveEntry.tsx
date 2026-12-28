import type { Entry } from "@shikanime-studio/vfs";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
import { useReported } from "../../hooks/drive/useReported";
import { useWords } from "../../i18n/messages";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** Asks before a file or a folder is deleted. */
export function RemoveEntry({
  entry,
  onClose,
}: {
  entry: Entry | null;
  onClose: () => void;
}) {
  const t = useWords();
  const { atoms } = useDrivePlace();
  const remove = useAtomSet(atoms.remove, { mode: "promiseExit" });
  const reported = useReported();
  const [isRemoving, setIsRemoving] = useState(false);
  return (
    <AlertDialog
      actionLabel={t("drive.delete")}
      description={t(
        entry?.kind === "folder" ? "drive.deleteFolder" : "drive.deleteFile",
      )}
      isActionLoading={isRemoving}
      isOpen={entry !== null}
      onAction={async () => {
        if (!entry) return;
        setIsRemoving(true);
        await reported(remove(entry.id));
        setIsRemoving(false);
        onClose();
      }}
      onOpenChange={(isOpen) => (isOpen ? null : onClose())}
      title={t("drive.deleteTitle", { name: entry?.name ?? "" })}
    />
  );
}
