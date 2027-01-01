import type { FileItem } from "../../lib/photos/fs";
import type { ToolGroup } from "../../lib/workspace/tool-groups";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useRef } from "react";
import { useAtHand } from "../../hooks/workspace/useAtHand";
import { useGroupTitle } from "../../hooks/workspace/useGroupTitle";
import { useSought } from "../../hooks/workspace/useSought";
import { GroupAttribute } from "../../hooks/workspace/useToolDrag";
import { useTools } from "../../hooks/workspace/useTools";
import { useWords } from "../../i18n/messages";
import { soughtGroup } from "../../lib/workspace/sought-atoms";
import { toolsInGroup } from "../../lib/workspace/tools";
import { isEditGroup } from "../../lib/workspace/workspaces";
import { Needing } from "../attention/Needing";
import { toolColumns } from "../workspace/ToolList";
import { ChangeGroup } from "./ChangeGroup";
import { GroupedTool } from "./GroupedTool";

/** The tools of a group under each other, which can be dragged elsewhere. */
export function GroupTools({
  group,
  fileItem,
}: {
  group: ToolGroup;
  fileItem: FileItem;
}) {
  const t = useWords();
  const titleOf = useGroupTitle();
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, soughtGroup(group.id));
  const tools = toolsInGroup(group, useTools(), fileItem, useAtHand());
  return (
    <div
      ref={ref}
      role="group"
      aria-label={titleOf(group)}
      {...{ [GroupAttribute]: group.id }}
      className="min-h-full px-3"
    >
      {tools.length === 0 ? (
        <EmptyState title={t("panel.nothing")} isCompact />
      ) : (
        <Needing of="edits">
          <div className={toolColumns}>
            {tools.map((tool) => (
              <GroupedTool
                key={tool.id}
                fileItem={fileItem}
                group={group}
                tool={tool}
              />
            ))}
          </div>
        </Needing>
      )}
      {!isEditGroup(group.id) && <ChangeGroup group={group} />}
    </div>
  );
}
