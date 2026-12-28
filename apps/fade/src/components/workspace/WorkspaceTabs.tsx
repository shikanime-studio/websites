import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useTools } from "../../hooks/workspace/useTools";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { placesAtom } from "../../lib/plugins/plugin-atoms";
import { phoneToolOf } from "../../lib/workspace/tools";
import {
  frameToolAtom,
  shownToolAtom,
} from "../../lib/workspace/workspace-atoms";
import { Workspaces } from "../../lib/workspace/workspaces";

/**
 * The workspaces under the thumb. On a phone held upright, a second tap on the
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

  const select = (next: Workspace) => {
    const isOpen = next === workspace;
    open(isOpen ? undefined : next);
    // There is no room for a button that starts it as well.
    if (next !== "frame" || isOpen) return;
    const tool = phoneToolOf(next, tools, taken.frame)?.id;
    if (tool === "crop" || tool === "heal") holdFrameTool(tool);
  };

  if (!isPhone) {
    return (
      <StudioTabBar
        label={t("workspaces")}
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
      label={t("workspaces")}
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
