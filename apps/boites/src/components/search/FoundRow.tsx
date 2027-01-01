import type { StudioListPlace } from "@shikanime-studio/design/list";
import type { Found } from "../../lib/search/names";
import { Link } from "@astryxdesign/core/Link";
import { FileIcon, FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { foundAddress } from "../../lib/files/addresses";

/** One thing that was found, and where it is, which its name opens. */
export function FoundRow({
  found,
  place,
}: {
  found: Found;
  place: StudioListPlace;
}) {
  const t = useWords();
  const { entry, path } = found;
  const Icon = entry.kind === "folder" ? FolderClosed : FileIcon;
  return (
    <li
      {...place}
      className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="flex min-w-0 grow flex-col">
        <Link className="min-w-0 truncate" href={foundAddress(found)}>
          {entry.name}
        </Link>
        <span className="text-secondary truncate text-xs">
          {[t("files.top"), ...path.map(({ name }) => name)].join(" / ")}
        </span>
      </span>
    </li>
  );
}
