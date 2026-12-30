import type { Panel } from "../../lib/workspace/panel-atoms";
import { gripClass, usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { PanelTab } from "./PanelTab";

/** Room for an icon and a name of usual length. */
const NamedWidth = 110;

/** The panels that share a space. What is left of the bar moves all of them. */
export function PanelTabs({
  panels,
  front,
  width,
}: {
  panels: readonly Panel[];
  front: Panel;
  width: number;
}) {
  const { handlers } = usePanelDrag(panels.map(({ id }) => id));
  const behind = width < panels.length * NamedWidth ? "icon" : "named";
  return (
    <div className="flex min-w-0 flex-1">
      <div role="tablist" className="flex min-w-0">
        {panels.map((panel) => (
          <PanelTab
            key={panel.id}
            panel={panel}
            look={panel === front ? "front" : behind}
          />
        ))}
      </div>
      <div data-panel-grip className={`${gripClass} flex-1`} {...handlers} />
    </div>
  );
}
