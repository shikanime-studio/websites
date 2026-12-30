import type { Space } from "../../lib/workspace/grid";
import type { Look } from "../../lib/workspace/grid-boxes";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { StudioIconButton } from "@shikanime-studio/design";
import { gripClass, usePanelDrag } from "../../hooks/workspace/usePanelDrag";
import { usePanels } from "../../hooks/workspace/usePanels";
import { usePanelsOf } from "../../hooks/workspace/usePanelsOf";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { nameIn } from "../../lib/workspace/panel-atoms";

/** A folded space: a title in a column, and in a row an icon for each panel. */
export function FoldedPanels({
  space,
  look,
}: {
  space: Space;
  look: Exclude<Look, "open">;
}) {
  const panels = usePanelsOf(space);
  return (
    <div
      className={`flex h-full ${
        look === "strip" ? "flex-col items-center pt-1" : "items-stretch"
      }`}
    >
      {panels.map((panel) => (
        <FoldedPanel key={panel.id} panel={panel} look={look} />
      ))}
    </div>
  );
}

function FoldedPanel({
  panel,
  look,
}: {
  panel: Panel;
  look: Exclude<Look, "open">;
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
      <div {...handlers}>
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
    <button
      type="button"
      aria-label={label}
      className={`${gripClass} studio-label flex-1 px-3`}
      {...handlers}
      onClick={open}
    >
      <Icon aria-hidden className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{titleOf(title)}</span>
    </button>
  );
}
