import type { Workspace } from "../lib/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone } from "../hooks/useIsPhone";
import { useWorkspace } from "../hooks/useWorkspace";
import { useWords } from "../i18n/messages";
import { frameToolAtom, shownToolAtom } from "../lib/workspace-atoms";
import { Workspaces } from "../lib/workspaces";
import { WorkspaceIcons } from "./icons";

/**
 * The workspaces under the thumb. On a phone held upright, a second tap on the
 * open one leaves only the photo.
 */
export function WorkspaceTabs() {
  const t = useWords();
  const { workspace, open } = useWorkspace();
  const { selectedFile } = useGallery();
  const isPhone = useIsPhone();
  const holdFrameTool = useAtomSet(frameToolAtom);
  const { frame = "crop" } = useAtomValue(shownToolAtom);

  const select = (next: Workspace) => {
    if (!isPhone) {
      open(next);
      return;
    }
    const isOpen = next === workspace;
    open(isOpen ? undefined : next);
    // There is no room for a button that starts it as well.
    if (next === "frame" && !isOpen && frame !== "lens") {
      holdFrameTool(frame === "heal" ? "heal" : "crop");
    }
  };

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
