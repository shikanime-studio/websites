import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useGallery } from "../../hooks/photos/useGallery";
import { useProjectsHome } from "../../hooks/projects/useProjectsHome";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useTools } from "../../hooks/workspace/useTools";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { phoneToolOf } from "../../lib/workspace/tools";
import {
  frameToolAtom,
  isFrameTool,
  shownToolAtom,
} from "../../lib/workspace/workspace-atoms";
import { Workspaces } from "../../lib/workspace/workspaces";

/**
 * The projects and the workspaces under the thumb. On a phone held upright, a second tap on the
 * open one leaves only the photo. On its side there are the places instead, as
 * the tools are beside the photo.
 */
export function WorkspaceTabs() {
  const t = useWords();
  const { workspace, place, open, openPlace } = useWorkspace();
  const { selectedFile } = useGallery();
  const isPhone = useIsPhone();
  const holdFrameTool = useAtomSet(frameToolAtom);
  const taken = useAtomValue(shownToolAtom);
  const tools = useTools();
  const places = useAtomValue(placesAtom);
  const home = useProjectsHome();

  const select = (next: Workspace) => {
    const isOpen = next === workspace;
    open(isOpen ? undefined : next);
    // There is no room for a button that starts it as well.
    if (next !== "frame" || isOpen) return;
    const tool = phoneToolOf(next, tools, taken.frame)?.id;
    if (isFrameTool(tool)) holdFrameTool(tool);
  };

  if (!isPhone) {
    return (
      <StudioTabBar
        home={home}
        label={t("workspaces")}
        renderLink={RouterLink}
        tabs={places.map(({ id, title, icon: Icon }) => ({
          label: t(title),
          icon: <Icon aria-hidden />,
          active: id === place,
          isDisabled: !selectedFile,
          onSelect: () => openPlace(id),
        }))}
      />
    );
  }
  return (
    <StudioTabBar
      home={home}
      label={t("workspaces")}
      renderLink={RouterLink}
      tabs={Workspaces.map((id) => {
        const Icon = WorkspaceIcons[id];
        return {
          label: t(`workspace.${id}`),
          icon: <Icon aria-hidden />,
          active: id === workspace,
          isDisabled: !selectedFile,
          onSelect: () => select(id),
        };
      })}
    />
  );
}
