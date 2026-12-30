import type { FolderEntry } from "@shikanime-studio/vfs";
import { StudioPath } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { folderAddress } from "../../lib/files/addresses";

/** The folders above this one. Their names come with what is in it. */
export function FolderTrail({ path }: { path: readonly FolderEntry[] }) {
  const t = useWords();
  const levels = [
    { href: folderAddress([]), label: t("files.top") },
    ...path.map(({ name }, level) => ({
      href: folderAddress(path.slice(0, level + 1).map(({ id }) => id)),
      label: name,
    })),
  ];
  // The first alone is no page of its own: the folder is not known yet.
  return levels.length > 1 ? (
    <StudioPath current={levels.at(-1)?.label} levels={levels.slice(0, -1)} />
  ) : (
    <StudioPath levels={levels} />
  );
}
