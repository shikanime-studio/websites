import type { Entry } from "@shikanime-studio/vfs";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useWords } from "../../i18n/messages";
import { fileAddress } from "../../lib/drive/addresses";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** What can be done with one file or folder. */
export function EntryMenu({
  entry,
  onRemove,
}: {
  entry: Entry;
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const { files } = useDrivePlace();
  return (
    <MoreMenu
      items={[
        ...(entry.kind === "file"
          ? [
              {
                label: t("drive.download"),
                onClick: () =>
                  window.location.assign(fileAddress(files, entry)),
              },
            ]
          : []),
        {
          label: t("drive.delete"),
          onClick: () => onRemove(entry),
          isDisabled: entry.isLocked === true,
        },
      ]}
      label={t("drive.actions", { name: entry.name })}
      size="sm"
      variant="ghost"
    />
  );
}
