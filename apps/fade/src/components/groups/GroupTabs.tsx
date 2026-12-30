import type { ToolGroup } from "../../lib/workspace/tool-groups";
import { useAtomSet } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Plus } from "lucide-react";
import { useGroupTitle } from "../../hooks/workspace/useGroupTitle";
import { usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { GroupTabAttribute, NewGroup } from "../../hooks/workspace/useToolDrag";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useWords } from "../../i18n/messages";
import { askedGroupAtom } from "../../lib/workspace/group-atoms";

/** The groups that are in the tools, all in sight, and the one that is open. */
export function GroupTabs() {
  const t = useWords();
  const { inside, shown } = useToolGroups();
  const ask = useAtomSet(askedGroupAtom);
  return (
    <div className="border-border flex shrink-0 items-start border-b px-2">
      <div
        role="tablist"
        aria-label={t("groups")}
        className="flex min-w-0 flex-1 flex-wrap"
      >
        {inside.map((group) => (
          <GroupTab key={group.id} group={group} isShown={group === shown} />
        ))}
      </div>
      <div {...{ [GroupTabAttribute]: NewGroup }}>
        <StudioIconButton
          icon={<Plus className="h-4 w-4" />}
          label={t("groups.new")}
          onClick={() => ask({ isNew: true, tools: [] })}
          size="sm"
          variant="ghost"
        />
      </div>
    </div>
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
      className={`studio-label max-w-full cursor-grab touch-none truncate border-b-2 px-1.5 py-1.5 select-none active:cursor-grabbing ${
        isShown
          ? "border-accent-bg text-primary font-bold"
          : "text-secondary hover:text-primary border-transparent"
      } ${isHeld ? "opacity-50" : ""}`}
      {...handlers}
      onClick={() => show(group.id)}
    >
      {titleOf(group)}
    </button>
  );
}
