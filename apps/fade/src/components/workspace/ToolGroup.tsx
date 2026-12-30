import type { FileItem } from "../../lib/photos/fs";
import type { AtHand } from "../../lib/workspace/tools";
import type { EditGroup } from "../../lib/workspace/workspaces";
import { Collapsible } from "@astryxdesign/core/Collapsible";
import { StudioIconButton } from "@shikanime-studio/design";
import { PanelRight } from "lucide-react";
import { useRef } from "react";
import { useEditGroups } from "../../hooks/workspace/useEditGroups";
import { byFold, usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useSought } from "../../hooks/workspace/useSought";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { WorkspaceIcons } from "../../lib/icons";
import { soughtGroup } from "../../lib/workspace/sought-atoms";
import { toolsInGroup } from "../../lib/workspace/tools";
import { Needing } from "../attention/Needing";
import { ToolList } from "./ToolList";

/** The tools of one kind of work, which fold away together. */
export function ToolGroup({
  group,
  fileItem,
  atHand,
}: {
  group: EditGroup;
  fileItem: FileItem;
  atHand: AtHand;
}) {
  const t = useWords();
  const { isOpen, setOpen } = useEditGroups();
  const { panel } = usePanels();
  const host = panel(group)?.within;
  const { isHeld, handlers } = usePanelDrag([group], byFold);
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, soughtGroup(group));
  const tools = toolsInGroup(group, useTools(), fileItem, atHand);
  if (tools.length === 0) return null;
  const Icon = WorkspaceIcons[group];

  return (
    <div
      ref={ref}
      role="group"
      aria-label={t(`workspace.${group}`)}
      className={`border-border-strong relative border-t px-3 ${
        isHeld ? "opacity-50" : ""
      }`}
      {...handlers}
    >
      <Collapsible
        isOpen={isOpen(group)}
        onOpenChange={(value) => setOpen(group, value)}
        trigger={
          <div className="flex items-center gap-2 py-1">
            <Icon aria-hidden className="h-4.5 w-4.5" />
            <span className="studio-label font-bold">
              {t(`workspace.${group}`)}
            </span>
          </div>
        }
      >
        {isOpen(group) && (
          <Needing of="edits">
            <ToolList fileItem={fileItem} tools={tools} />
          </Needing>
        )}
      </Collapsible>
      {host !== undefined && <PullOut group={group} host={host} />}
    </div>
  );
}

/** Gives a group a panel of its own, under the one that it is in. */
function PullOut({ group, host }: { group: EditGroup; host: string }) {
  const t = useWords();
  const { place, change } = usePanels();
  const label = t("panel.pullOut", { panel: t(`workspace.${group}`) });
  return (
    <div className="absolute top-0 right-9">
      <StudioIconButton
        icon={<PanelRight className="h-4 w-4" />}
        label={label}
        onClick={() =>
          change({
            ...{ _tag: "move", place, ids: [group] },
            spot: { _tag: "beside", panel: host, side: "bottom" },
          })
        }
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
