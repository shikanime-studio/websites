import type { Panel } from "../../lib/workspace/panel-atoms";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import {
  gripClass,
  TabAttribute,
  usePanelDrag,
} from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useTitles } from "../../i18n/titles";
import { nameIn } from "../../lib/workspace/panel-atoms";

/** Its panel starts anew when it comes to the front, and the tab with it. */
const focusTab = (id: string) =>
  document
    .querySelector<HTMLElement>(`[${TabAttribute}="${CSS.escape(id)}"]`)
    ?.focus();

/**
 * The title of a panel. A click has it in front of those that it shares a space
 * with, two fold them all, and a drag moves it.
 */
export function PanelTab({
  panel,
  look,
}: {
  panel: Panel;
  look: "front" | "named" | "icon";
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
    requestAnimationFrame(() => focusTab(panel.id));
  };
  return (
    <Tooltip content={name} isEnabled={look === "icon"}>
      <button
        type="button"
        role="tab"
        aria-label={name}
        aria-selected={isFront}
        {...{ [TabAttribute]: panel.id }}
        className={`${gripClass} studio-label border-r-border border-t-2 border-r px-2.5 ${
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
