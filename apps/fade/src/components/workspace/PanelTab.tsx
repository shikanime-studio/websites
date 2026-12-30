import type { Panel } from "../../lib/workspace/panel-atoms";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import {
  focusTab,
  gripClass,
  scrolledGripClass,
  TabAttribute,
  usePanelDrag,
} from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useTitles } from "../../i18n/titles";
import { nameIn } from "../../lib/workspace/panel-atoms";

/** Names are cut before the tabs scroll. An icon can't be. */
const leastWidth = {
  front: "min-w-24",
  named: "min-w-16",
  icon: "shrink-0",
} as const;

/**
 * The title of a panel. A click has it in front of those that it shares a space
 * with, two fold them all, and a drag moves it.
 */
export function PanelTab({
  panel,
  look,
  isInScroll,
}: {
  panel: Panel;
  look: "front" | "named" | "icon";
  /** Whether there are more tabs than fit, so that a finger scrolls them. */
  isInScroll: boolean;
}) {
  const titleOf = useTitles();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag([panel.id]);
  const { title, icon: Icon } = nameIn(panel, place);
  const name = titleOf(title);
  const isFront = look === "front";
  const show = () => {
    if (isFront) return;
    change({ _tag: "reveal", place, id: panel.id });
    focusTab(panel.id);
  };
  return (
    <Tooltip content={name} isEnabled={look === "icon"}>
      <button
        type="button"
        role="tab"
        aria-label={name}
        aria-selected={isFront}
        {...{ [TabAttribute]: panel.id }}
        className={`${isInScroll ? scrolledGripClass : gripClass} studio-label border-r-border ${leastWidth[look]} border-t-2 border-r px-2.5 ${
          isFront
            ? "border-t-accent-bg text-primary"
            : "text-secondary hover:text-primary border-t-transparent bg-black/5 dark:bg-white/5"
        }`}
        {...handlers}
        onClick={show}
        onDoubleClick={() => {
          if (!isFront) return;
          change({ _tag: "fold", place, ids: [panel.id], isFolded: true });
        }}
      >
        <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
        {look !== "icon" && <span className="truncate">{name}</span>}
      </button>
    </Tooltip>
  );
}
