import type { Entry, FolderEntry } from "@shikanime-studio/vfs";
import { Link } from "@astryxdesign/core/Link";
import { FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { folderAddress } from "../../lib/drive/addresses";
import { useDrivePlace } from "../../lib/drive/drive-place";
import { EntryMenu } from "./EntryMenu";

/** The folders in the one that is open. */
export function FolderList({
  folders,
  way,
  onRemove,
}: {
  folders: readonly FolderEntry[];
  /** The ids on the way to the open folder, and its own. */
  way: readonly string[];
  onRemove: (entry: Entry) => void;
}) {
  const t = useWords();
  const { address } = useDrivePlace();
  if (folders.length === 0) return null;
  return (
    <ul
      aria-label={t("drive.folders")}
      className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4"
    >
      {folders.map((entry) => (
        <li
          className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
          key={entry.id}
        >
          <FolderClosed aria-hidden className="size-4 shrink-0" />
          <Link
            className="min-w-0 grow truncate py-1"
            href={folderAddress(address, [...way, entry.id])}
          >
            {entry.name}
          </Link>
          <EntryMenu entry={entry} onRemove={onRemove} />
        </li>
      ))}
    </ul>
  );
}
