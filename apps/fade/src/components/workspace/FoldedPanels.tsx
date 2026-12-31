import type { Space } from "../../lib/workspace/grid";
import type { Look } from "../../lib/workspace/grid-boxes";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { Tooltip } from "@astryxdesign/core/Tooltip";
import { StudioIconButton } from "@shikanime-studio/design";
import {
  gripClass,
  scrolledGripClass,
  usePanelDrag,
} from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { usePanelsOf } from "../../hooks/workspace/usePanelsOf";
import {
  tabScrollClass,
  useTabScroll,
} from "../../hooks/workspace/useTabScroll";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { FoldedAttribute } from "../../lib/pointing/whereabouts";
import { hasRoomForNames, nameIn } from "../../lib/workspace/panel-atoms";

/** A folded space: a title in a column, and in a row an icon for each panel. */
export function FoldedPanels({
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
  return (
    <div
      className={`flex h-full ${
        look === "strip"
          ? "flex-col items-center overflow-y-auto overscroll-y-contain pt-1 [scrollbar-width:none]"
          : `items-stretch ${tabScrollClass}`
      }`}
      {...(look === "bar" && row)}
    >
      {panels.map((panel) => (
        <FoldedPanel
          key={panel.id}
          panel={panel}
          look={look}
          isNamed={hasRoomForNames(panels, width)}
          isInScroll={isOver}
        />
      ))}
    </div>
  );
}

function FoldedPanel({
  panel,
  look,
  isNamed,
  isInScroll,
}: {
  panel: Panel;
  look: Exclude<Look, "open">;
  /** Whether a bar has room for the names, or only for icons. */
  isNamed: boolean;
  isInScroll: boolean;
}) {
  const t = useWords();
  const titleOf = useTitles();
  const { place, change } = usePanels();
  const { handlers } = usePanelDrag([panel.id]);
  const { title, icon: Icon } = nameIn(panel, place);
  const label = t("panel.show", { panel: titleOf(title) });
  const open = () => change({ _tag: "reveal", place, id: panel.id });
  if (look === "strip") {
    return (
      <div
        {...{ [FoldedAttribute]: panel.id }}
        className="shrink-0"
        {...handlers}
      >
        <StudioIconButton
          icon={<Icon className="h-4 w-4" />}
          label={label}
          variant="ghost"
          onClick={open}
        />
      </div>
    );
  }
  return (
    <Tooltip content={label} isEnabled={!isNamed}>
      <button
        type="button"
        aria-label={label}
        {...{ [FoldedAttribute]: panel.id }}
        className={`${isInScroll ? scrolledGripClass : gripClass} studio-label max-w-full shrink-0 px-3`}
        {...handlers}
        onClick={open}
      >
        <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
        {isNamed && <span className="truncate">{titleOf(title)}</span>}
      </button>
    </Tooltip>
  );
}
