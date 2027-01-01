import type { TilePanel } from "../../tiles/tiles-context";
import { Fragment } from "react";
import { hasRoomForNames } from "../../tiles/grid-boxes";
import { usePanelDrag } from "../../tiles/usePanelDrag";
import { useTabScroll } from "../../tiles/useTabScroll";
import { TileTab } from "./TileTab";

/** The panels that share a tile. What is left of the bar moves all of them. */
export function TileTabs({
  panels,
  front,
  width,
}: {
  panels: readonly TilePanel[];
  front: TilePanel;
  width: number;
}) {
  const { handlers } = usePanelDrag(panels.map(({ id }) => id));
  const { isOver, row } = useTabScroll(front.id);
  const behind = hasRoomForNames(panels.length, width) ? "named" : "icon";
  return (
    <div className="studio-tiles__tabs">
      <div
        role="tablist"
        className="studio-tiles__row"
        data-over={isOver ? "" : undefined}
        {...row}
      >
        {panels.map((panel) =>
          panel.tabs ? (
            <Fragment key={panel.id}>
              {panel.tabs(panel.id === front.id)}
            </Fragment>
          ) : (
            <TileTab
              key={panel.id}
              panel={panel}
              look={panel.id === front.id ? "front" : behind}
            />
          ),
        )}
      </div>
      <div
        data-panel-grip
        className="studio-tiles__rest studio-tiles__grip"
        {...handlers}
      />
    </div>
  );
}
