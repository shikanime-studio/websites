import type { Space } from "../../tiles/grid";
import type { Look } from "../../tiles/grid-boxes";
import type { TilePanel } from "../../tiles/tiles-context";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { useStudioWords } from "../../i18n/words";
import { hasRoomForNames } from "../../tiles/grid-boxes";
import { inBubble } from "../../tiles/in-bubble";
import { FoldedAttribute } from "../../tiles/marks";
import { usePanelsOf, useTiles } from "../../tiles/tiles-context";
import { usePanelDrag } from "../../tiles/usePanelDrag";
import { useTabScroll } from "../../tiles/useTabScroll";
import { StudioIconButton } from "../icons/StudioIconButton";
import { PanelIcon } from "./PanelIcon";

/** A folded tile: a title in a column, and in a row an icon for each panel. */
export function FoldedTile({
  space,
  look,
  width,
}: {
  space: Space;
  look: Exclude<Look, "open">;
  width: number;
}) {
  const panels = usePanelsOf(space);
  const { isOver, row } = useTabScroll();
  if (look === "strip") {
    return (
      <div className="studio-tiles__strip">
        {panels.map((panel) => (
          <FoldedIcon key={panel.id} panel={panel} />
        ))}
      </div>
    );
  }
  const isNamed = hasRoomForNames(panels.length, width);
  return (
    <div
      className="studio-tiles__bar studio-tiles__row"
      data-over={isOver ? "" : undefined}
      {...row}
    >
      {panels.map((panel) => (
        <FoldedName key={panel.id} panel={panel} isNamed={isNamed} />
      ))}
    </div>
  );
}

/** What opens a folded panel, and what that is called. */
function useOpening({ id, name }: TilePanel) {
  const { tileShow } = useStudioWords();
  const { change } = useTiles();
  const { handlers } = usePanelDrag([id]);
  return {
    label: tileShow.replace("{panel}", () => name),
    open: () => change({ _tag: "reveal", id }),
    handlers,
  };
}

function FoldedIcon({ panel }: { panel: TilePanel }) {
  const { label, open, handlers } = useOpening(panel);
  return (
    <div
      {...{ [FoldedAttribute]: panel.id }}
      className="studio-tiles__icon"
      {...handlers}
    >
      <StudioIconButton
        icon={<PanelIcon isNamed={false} panel={panel} />}
        label={label}
        tooltip={inBubble(label, panel)}
        variant="ghost"
        onClick={open}
      />
    </div>
  );
}

function FoldedName({
  panel,
  isNamed,
}: {
  panel: TilePanel;
  /** Whether a bar has room for the names, or only for icons. */
  isNamed: boolean;
}) {
  const { label, open, handlers } = useOpening(panel);
  return (
    <Tooltip
      content={inBubble(label, panel)}
      isEnabled={!isNamed || panel.trouble !== undefined}
    >
      <button
        type="button"
        aria-label={label}
        {...{ [FoldedAttribute]: panel.id }}
        className="studio-tiles__folded studio-tiles__grip studio-label"
        {...handlers}
        onClick={open}
      >
        <PanelIcon isNamed={isNamed} panel={panel} />
        {isNamed ? <span>{panel.name}</span> : null}
      </button>
    </Tooltip>
  );
}
