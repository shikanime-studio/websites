import type { FolderEntry } from "@shikanime-studio/vfs";
import type { ReactNode } from "react";
import { StudioLongList } from "@shikanime-studio/design/list";
import { CornerLeftUp, FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Shows a name as it was written, which the keys of the studio don't. */
const FolderKey = ({
  icon,
  label,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) => (
  <button
    className="hover:bg-surface flex min-h-10 w-full cursor-pointer items-center gap-2 px-2 text-left text-sm"
    onClick={onClick}
    type="button"
  >
    {icon}
    <span className="min-w-0 truncate">{label}</span>
  </button>
);

/** Goes through the folders without leaving the page, one at a time. */
export function FolderPicker({
  way,
  folders,
  onGo,
}: {
  /** The folders on the way to the open one, and that one. */
  way: readonly FolderEntry[];
  /** The folders in it. */
  folders: readonly FolderEntry[];
  onGo: (way: readonly FolderEntry[]) => void;
}) {
  const t = useWords();
  const above = way.at(-2)?.name ?? t("files.top");
  return (
    <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
      {way.length > 0 ? (
        <FolderKey
          icon={<CornerLeftUp className="size-4 shrink-0" />}
          label={t("files.moveUp", { name: above })}
          onClick={() => onGo(way.slice(0, -1))}
        />
      ) : null}
      <StudioLongList
        aria-label={t("files.folders")}
        className="m-0 flex list-none flex-col gap-1 p-0"
        items={folders}
        keyOf={({ id }) => id}
      >
        {(folder, place) => (
          <li {...place}>
            <FolderKey
              icon={<FolderClosed className="size-4 shrink-0" />}
              label={folder.name}
              onClick={() => onGo([...way, folder])}
            />
          </li>
        )}
      </StudioLongList>
      {folders.length === 0 ? (
        <p className="text-secondary m-0 p-2 text-sm">{t("files.moveEmpty")}</p>
      ) : null}
    </div>
  );
}
