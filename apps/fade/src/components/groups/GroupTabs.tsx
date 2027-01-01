import type { ToolGroup } from "../../lib/workspace/tool-groups";
import { useAtomValue } from "@effect/atom-react";
import { usePanelDrag } from "@shikanime-studio/design/tiles";
import { Plus } from "lucide-react";
import { createElement } from "react";
import { useGroupTitle } from "../../hooks/workspace/useGroupTitle";
import { GroupTabAttribute, NewGroup } from "../../hooks/workspace/useToolDrag";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { groupIcon } from "../../lib/icons";
import { heldToolAtom } from "../../lib/workspace/panel-atoms";

/** The groups that are in the tools, as the tabs of the tile that they are in. */
export function GroupTabs({ isFront }: { isFront: boolean }) {
  const { inside, shown } = useToolGroups();
  const isToolHeld = useAtomValue(heldToolAtom) !== null;
  return (
    <>
      {inside.map((group) => (
        <GroupTab
          key={group.id}
          group={group}
          isShown={isFront && group === shown}
        />
      ))}
      {isToolHeld && (
        <div
          {...{ [GroupTabAttribute]: NewGroup }}
          className="text-secondary flex items-center px-2"
        >
          <Plus aria-hidden className="h-4 w-4" />
        </div>
      )}
    </>
  );
}

/** A click opens a group, and a drag makes it a panel. */
function GroupTab({ group, isShown }: { group: ToolGroup; isShown: boolean }) {
  const titleOf = useGroupTitle();
  const { show } = useToolGroups();
  const { isHeld, handlers } = usePanelDrag([group.id]);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isShown}
      {...{ [GroupTabAttribute]: group.id }}
      className="studio-tiles__own studio-tiles__grip studio-label"
      data-held={isHeld ? "" : undefined}
      {...handlers}
      onClick={() => show(group.id)}
    >
      {createElement(groupIcon(group), { "aria-hidden": true })}
      <span className="max-w-full">{titleOf(group)}</span>
    </button>
  );
}
