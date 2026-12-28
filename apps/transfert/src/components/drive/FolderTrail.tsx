import type { Entry } from "@shikanime-studio/vfs";
import { StudioPath } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { levelsOf } from "../../lib/drive/addresses";
import { useDrivePlace } from "../../lib/drive/drive-place";

/** The folders above this one. Their names come with what is in it. */
export function FolderTrail({ path }: { path: readonly Entry[] }) {
  const t = useWords();
  const own = { href: "/drive", label: t("drive.yourFiles") };
  const levels = levelsOf(own, useDrivePlace(), path);
  // The first alone is no page of its own: the folder is not known yet.
  return levels.length > 1 ? (
    <StudioPath current={levels.at(-1)?.label} levels={levels.slice(0, -1)} />
  ) : (
    <StudioPath levels={levels} />
  );
}
