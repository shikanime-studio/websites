import type { TilePanel } from "../../tiles/tiles-context";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { TabAttribute } from "../../tiles/marks";
import { useTiles } from "../../tiles/tiles-context";
import { usePanelDrag } from "../../tiles/usePanelDrag";

/** Its panel starts anew when it comes to the front, and the tab with it. */
const focusTab = (id: string) =>
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>(`[${TabAttribute}="${CSS.escape(id)}"]`)
      ?.focus(),
  );

/**
 * The title of a panel. A click has it in front of those that it shares a tile
 * with, two fold them all, and a drag moves it.
 */
export function TileTab({
  panel: { id, name, icon },
  look,
}: {
  panel: TilePanel;
  look: "front" | "named" | "icon";
}) {
  const { change } = useTiles();
  const { handlers } = usePanelDrag([id]);
  const isFront = look === "front";
  const show = () => {
    if (isFront) return;
    change({ _tag: "reveal", id });
    focusTab(id);
  };
  const fold = () => {
    if (isFront) change({ _tag: "fold", ids: [id], isFolded: true });
  };
  return (
    <Tooltip content={name} isEnabled={look === "icon"}>
      <button
        type="button"
        role="tab"
        aria-label={name}
        aria-selected={isFront}
        {...{ [TabAttribute]: id }}
        className="studio-tiles__tab studio-tiles__grip studio-label"
        data-look={look}
        {...handlers}
        onClick={show}
        onDoubleClick={fold}
      >
        {icon}
        {look === "icon" ? null : <span>{name}</span>}
      </button>
    </Tooltip>
  );
}
