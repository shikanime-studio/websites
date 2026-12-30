import type { FileItem } from "../../lib/photos/fs";
import type { ToolGroup } from "../../lib/workspace/tool-groups";
import type { Tool } from "../../lib/workspace/tools";
import { useRef } from "react";
import { useSought } from "../../hooks/workspace/useSought";
import { ToolAttribute, useToolDrag } from "../../hooks/workspace/useToolDrag";
import { ToolContext } from "../../lib/workspace/tool-context";
import { canChange } from "../../lib/workspace/tool-groups";
import { toolItem } from "../workspace/ToolList";

interface GroupedToolProps {
  tool: Tool;
  group: ToolGroup;
  fileItem: FileItem;
}

/** One tool of a group, which is dragged by its name. */
export function GroupedTool({ tool, group, fileItem }: GroupedToolProps) {
  const { id, render } = tool;
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, id);
  const { isHeld, handlers } = useToolDrag(id);
  return (
    <div
      ref={ref}
      {...{ [ToolAttribute]: id }}
      className={`${toolItem} ${isHeld ? "opacity-50" : ""}`}
      {...(canChange(group.id) && handlers)}
    >
      <ToolContext value={id}>{render(fileItem)}</ToolContext>
    </div>
  );
}
