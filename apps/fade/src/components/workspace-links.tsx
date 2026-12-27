import type { StudioHeaderLink } from "@shikanime-studio/design";
import type { Workspace } from "../lib/workspaces";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";
import { WorkspaceIcons } from "./icons";

/** The workspaces in the header of a wide window, from any page. */
export const workspaceLinks = (open?: Workspace): StudioHeaderLink[] =>
  Workspaces.map((id) => {
    const Icon = WorkspaceIcons[id];
    return {
      href: `/?workspace=${id}`,
      label: WorkspaceLabels[id],
      icon: <Icon aria-hidden />,
      active: id === open,
    };
  });
