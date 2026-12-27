import type { StudioHeaderLink } from "@shikanime-studio/design";
import type { Workspace } from "../lib/workspaces";
import { useWords } from "../i18n/messages";
import { Workspaces } from "../lib/workspaces";
import { WorkspaceIcons } from "./icons";

/** The workspaces in the header of a wide window, from any page. */
export function useWorkspaceLinks(open?: Workspace): StudioHeaderLink[] {
  const t = useWords();
  return Workspaces.map((id) => {
    const Icon = WorkspaceIcons[id];
    return {
      href: `/?workspace=${id}`,
      label: t(`workspace.${id}`),
      icon: <Icon aria-hidden />,
      active: id === open,
    };
  });
}
