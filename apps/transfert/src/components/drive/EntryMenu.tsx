import type { DropdownMenuItemData } from "@astryxdesign/core/DropdownMenu";
import type { Entry } from "@shikanime-studio/vfs";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { useIsOnline } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { isOnlyHere } from "../../lib/drive/addresses";

/** What can be done with one file or folder. */
export function EntryMenu({
  entry,
  items = [],
  onRemove,
}: {
  entry: Entry;
  /** What can be done besides deleting it. */
  items?: readonly DropdownMenuItemData[];
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const isOnline = useIsOnline();
  return (
    <MoreMenu
      items={[
        ...items,
        {
          label: t("drive.delete"),
          onClick: () => onRemove(entry),
          // What the drive has can't be deleted without it.
          isDisabled:
            entry.isLocked === true || !(isOnline || isOnlyHere(entry)),
        },
      ]}
      label={t("drive.actions", { name: entry.name })}
      size="sm"
      variant="ghost"
    />
  );
}
