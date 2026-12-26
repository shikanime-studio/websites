import type { LucideIcon } from "lucide-react";
import type { Tool } from "../lib/tool-atoms";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioTabBar } from "@shikanime-studio/design";
import {
  Bandage,
  Bookmark,
  Crop,
  Ellipsis,
  Layers,
  SlidersHorizontal,
} from "lucide-react";
import { useGallery } from "../hooks/useGallery";
import { activeEditsAtom } from "../lib/edits-atoms";
import { toolAtom, Tools } from "../lib/tool-atoms";

const Icons: Readonly<Record<Tool, LucideIcon>> = {
  Adjust: SlidersHorizontal,
  Crop,
  Heal: Bandage,
  Overlays: Layers,
  Presets: Bookmark,
  More: Ellipsis,
};

/** The tools under the thumb. The one in hand is put away by a second tap. */
export function ToolTabs() {
  const [inHand, take] = useAtom(toolAtom);
  const { selectedFile } = useGallery();
  const canEdit = useAtomValue(activeEditsAtom) !== null;

  return (
    <StudioTabBar
      label="Tools"
      tabs={Tools.map((tool) => {
        const Icon = Icons[tool];
        return {
          label: tool,
          icon: <Icon aria-hidden />,
          active: tool === inHand,
          isDisabled: tool === "More" ? !selectedFile : !canEdit,
          onSelect: () => take(tool === inHand ? null : tool),
        };
      })}
    />
  );
}
