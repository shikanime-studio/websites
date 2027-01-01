import type { Standing } from "../../components/projects/DeleteProject";
import type { ProjectEntry } from "../../lib/projects/project-entries";
import { useIsOnline } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";

export type Doing = "rename" | "delete";

/** What can be done with a project. Its name is for its owner to choose. */
export function useProjectMenu(
  { local }: ProjectEntry,
  standing: Standing,
  onDo: (what: Doing) => void,
) {
  const t = useWords();
  const isOnline = useIsOnline();
  const isGuest = standing === "guest";
  // The server has to hear of a change to one that it knows.
  const isHeld = !isOnline && (local === null || local.shared !== undefined);
  return [
    {
      isDisabled: isGuest || isHeld,
      label: t("project.rename"),
      onClick: () => onDo("rename"),
    },
    {
      isDisabled: isHeld,
      label: t(isGuest ? "sharing.leave" : "project.delete"),
      onClick: () => onDo("delete"),
    },
  ];
}
