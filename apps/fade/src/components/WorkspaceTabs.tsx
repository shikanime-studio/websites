import type { LucideIcon } from "lucide-react";
import type { Workspace } from "../lib/workspaces";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import { Crop, Images, Palette, Share, Sparkles } from "lucide-react";
import { useGallery } from "../hooks/useGallery";
import { useIsPhone } from "../hooks/useIsPhone";
import { useWorkspace } from "../hooks/useWorkspace";
import { frameToolAtom, shownToolAtom } from "../lib/workspace-atoms";
import { WorkspaceLabels, Workspaces } from "../lib/workspaces";

const Icons: Readonly<Record<Workspace, LucideIcon>> = {
  library: Images,
  frame: Crop,
  color: Palette,
  effects: Sparkles,
  export: Share,
};

/**
 * The workspaces under the thumb. On a phone held upright, a second tap on the
 * open one leaves only the photo.
 */
export function WorkspaceTabs() {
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
      label="Workspaces"
      tabs={Workspaces.map((id) => {
        const Icon = Icons[id];
        return {
          label: WorkspaceLabels[id],
          icon: <Icon aria-hidden />,
          active: id === workspace,
          isDisabled: !selectedFile,
          onSelect: () => select(id),
        };
      })}
    />
  );
}
