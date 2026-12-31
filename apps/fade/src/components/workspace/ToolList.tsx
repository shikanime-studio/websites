import type { ReactNode } from "react";
import type { FileItem } from "../../lib/photos/fs";
import type { Tool } from "../../lib/workspace/tools";
import { useRef } from "react";
import { useSought } from "../../hooks/workspace/useSought";
import { ToolAttribute } from "../../hooks/workspace/useToolDrag";
import { ToolContext } from "../../lib/workspace/tool-context";

/** In a wide panel, tools under each other go on in further columns. */
export const toolColumns = "columns-[17rem] gap-6 pb-2";
export const toolItem = "group/tool break-inside-avoid";

/** Tools under each other, each with what it changes in the photo. */
export function ToolList({
  tools,
  fileItem,
}: {
  tools: readonly Tool[];
  fileItem: FileItem;
}) {
  return (
    <div className={toolColumns}>
      {tools.map(({ id, render }) => (
        <ToolItem key={id} id={id}>
          {render(fileItem)}
        </ToolItem>
      ))}
    </div>
  );
}

/** One tool, which the search can lead to. */
function ToolItem({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useSought(ref, id);
  return (
    <div ref={ref} {...{ [ToolAttribute]: id }} className={toolItem}>
      <ToolContext value={id}>{children}</ToolContext>
    </div>
  );
}
