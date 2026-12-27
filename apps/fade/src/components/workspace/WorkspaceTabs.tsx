import type { Workspace } from "../../lib/workspace/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { useGallery } from "../../hooks/photos/useGallery";
import { useIsPhone } from "../../hooks/useIsPhone";
import { useWorkspace } from "../../hooks/workspace/useWorkspace";
import { useWords } from "../../i18n/messages";
import {
  frameToolAtom,
  shownToolAtom,
} from "../../lib/workspace/workspace-atoms";
import { Places, Workspaces } from "../../lib/workspace/workspaces";
import { PlaceIcons, WorkspaceIcons } from "../icons";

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
  const { frame = "crop" } = useAtomValue(shownToolAtom);

  const select = (next: Workspace) => {
    const isOpen = next === workspace;
    open(isOpen ? undefined : next);
    // There is no room for a button that starts it as well.
    if (next === "frame" && !isOpen && frame !== "lens") {
      holdFrameTool(frame === "heal" ? "heal" : "crop");
    }
  };

  if (!isPhone) {
    return (
      <StudioTabBar
        label={t("workspaces")}
        tabs={Places.map((id) => {
          const Icon = PlaceIcons[id];
          return {
            label: t(`place.${id}`),
            icon: <Icon aria-hidden />,
            active: id === place,
            isDisabled: !selectedFile,
            onSelect: () => openPlace(id),
          };
        })}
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
