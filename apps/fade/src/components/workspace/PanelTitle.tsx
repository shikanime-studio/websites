import type { Panel } from "../../lib/workspace/panel-atoms";
import { gripClass, usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { nameIn } from "../../lib/workspace/panel-atoms";

/** It moves the panel when it is dragged, and folds it with two clicks. */
export function PanelTitle({ panel }: { panel: Panel }) {
  const t = useWords();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag(panel.id);
  const { title, icon: Icon } = nameIn(panel, place);
  return (
    <div
      className={`${gripClass} flex-1 pl-3`}
      {...handlers}
      onDoubleClick={() =>
        change({ _tag: "fold", place, ids: [panel.id], isFolded: true })
      }
    >
      <h2 className="studio-label m-0 flex min-w-0 items-center gap-2">
        <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{t(title)}</span>
      </h2>
    </div>
  );
}
