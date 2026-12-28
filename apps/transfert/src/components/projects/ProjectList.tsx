import type { ProjectFolder } from "@shikanime-studio/vfs/drive";
import { Link } from "@astryxdesign/core/Link";
import { Text } from "@astryxdesign/core/Text";
import { projectPath } from "@shikanime-studio/vfs/drive";
import { FolderClosed } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** Each project with whose it is, leading to its folder. */
export function ProjectList({
  folders,
}: {
  folders: readonly ProjectFolder[];
}) {
  const t = useWords();
  return folders.length === 0 ? (
    <Text color="secondary" size="sm">
      {t("projects.none")}
    </Text>
  ) : (
    <ul
      aria-label={t("projects.title")}
      className="m-0 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2 lg:grid-cols-4"
    >
      {folders.map(({ id, name, owner, isMine }) => (
        <li
          className="border-border bg-body flex min-w-0 items-center gap-2 border p-2"
          key={id}
        >
          <FolderClosed aria-hidden className="size-4 shrink-0" />
          <span className="flex min-w-0 grow flex-col">
            <Link className="truncate" href={projectPath(id)}>
              {name}
            </Link>
            <span className="text-secondary truncate text-xs">
              {isMine ? t("projects.mine") : t("projects.of", { name: owner })}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
