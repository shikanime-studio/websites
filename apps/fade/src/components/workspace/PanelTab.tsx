import type { Panel } from "../../lib/workspace/panel-atoms";
import { gripClass, usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { nameIn } from "../../lib/workspace/panel-atoms";

/** The title of one of the panels that share a space. */
export function PanelTab({
  panel,
  isFront,
}: {
  panel: Panel;
  isFront: boolean;
}) {
  const t = useWords();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag(panel.id);
  const { title, icon: Icon } = nameIn(panel, place);
  return (
    <button
      type="button"
      role="tab"
      aria-selected={isFront}
      className={`${gripClass} studio-label border-b-2 px-3 ${
        isFront
          ? "border-accent-bg text-primary"
          : "text-secondary border-transparent"
      }`}
      {...handlers}
      onClick={() => change({ _tag: "reveal", place, id: panel.id })}
    >
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{t(title)}</span>
    </button>
  );
}
