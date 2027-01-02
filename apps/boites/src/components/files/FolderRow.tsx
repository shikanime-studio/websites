import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { Doing } from "../../lib/files/doing";
import type { ShownFolder } from "../../lib/files/folder";
import { Link } from "@astryxdesign/core/Link";
import { MoreMenu } from "@astryxdesign/core/MoreMenu";
import { FolderClosed } from "lucide-react";
import { useEntryMenu } from "../../hooks/files/useEntryMenu";
import { useWords } from "../../i18n/messages";

/** One folder, which its name opens. */
export function FolderRow({
  folder,
  href,
  onDo,
  place,
}: {
  folder: ShownFolder;
  href: string;
  onDo: (doing: Doing) => void;
  place: StudioListPlace;
}) {
  const t = useWords();
  const items = useEntryMenu(folder, onDo);
  return (
    <li
      {...place}
      className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
    >
      <FolderClosed aria-hidden className="size-4 shrink-0" />
      <Link className="min-w-0 grow truncate py-1" href={href}>
        {folder.name}
      </Link>
      <MoreMenu
        items={items}
        label={t("files.actions", { name: folder.name })}
        size="sm"
        variant="ghost"
      />
    </li>
  );
}
