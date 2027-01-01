import type { ReactNode } from "react";
import type { Space } from "../../tiles/grid";
import type { Box } from "../../tiles/grid-boxes";
import type { TilePanel } from "../../tiles/tiles-context";
import { useStudioWords } from "../../i18n/words";
import { frontOf, holdsPreview } from "../../tiles/grid";
import { PanelAttribute } from "../../tiles/marks";
import { useHeld, usePanelsOf, useTiles } from "../../tiles/tiles-context";
import { FoldIcon } from "../icons/FoldIcon";
import { StudioIconButton } from "../icons/StudioIconButton";
import { TileTabs } from "./TileTabs";

/** The panel in front of a tile, under its tab and those of the others. */
export function OpenTile({ space, box }: { space: Space; box: Box }) {
  const { panel, renderPanel, renderAside } = useTiles();
  const panels = usePanelsOf(space);
  const front = panel(frontOf(space) ?? "");
  if (!front) return null;
  return (
    <TileOf panel={front}>
      <header
        className="studio-tiles__head"
        data-own={panels.some(({ tabs }) => tabs) ? "" : undefined}
      >
        <TileTabs panels={panels} front={front} width={box.width} />
        {renderAside?.(front.id)}
        {holdsPreview(space) ? null : <FoldButton panel={front} />}
      </header>
      <div className="studio-tiles__content">
        {renderPanel(front.id, { isWide: box.width > box.height })}
      </div>
      {/* Under it, so that nothing moves when it comes. */}
      {front.trouble?.notice ? (
        <div className="studio-tiles__notice">{front.trouble.notice}</div>
      ) : null}
    </TileOf>
  );
}

/** Pale while it is held. What is in it is not drawn anew for that. */
function TileOf({
  panel: { id, name },
  children,
}: {
  panel: TilePanel;
  children: ReactNode;
}) {
  const { held } = useHeld();
  return (
    <section
      aria-label={name}
      {...{ [PanelAttribute]: id }}
      className="studio-tiles__open"
      data-held={held?.ids.includes(id) ? "" : undefined}
    >
      {children}
    </section>
  );
}

function FoldButton({ panel: { id, name } }: { panel: TilePanel }) {
  const { tileHide } = useStudioWords();
  const { change } = useTiles();
  return (
    <StudioIconButton
      icon={<FoldIcon />}
      label={tileHide.replace("{panel}", () => name)}
      size="sm"
      variant="ghost"
      onClick={() => change({ _tag: "fold", ids: [id], isFolded: true })}
    />
  );
}
