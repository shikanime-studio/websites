import type { MessageKey } from "../../i18n/messages";
import type { Side } from "../../lib/workspace/grid";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { useWords } from "../../i18n/messages";
import { Sides, spaceOf } from "../../lib/workspace/grid";
import { nameIn } from "../../lib/workspace/panel-atoms";
import { startsWithin } from "../../lib/workspace/panels";
import { usePanels } from "./usePanels";

const MoveWords: Readonly<Record<Side, MessageKey>> = {
  left: "panel.move.left",
  right: "panel.move.right",
  top: "panel.move.top",
  bottom: "panel.move.bottom",
};

export interface PanelAction {
  readonly id: string;
  readonly label: string;
  readonly run: () => void;
}

/** Where a panel can be moved to, in words. */
export function usePanelActions(panel: Panel): readonly PanelAction[] {
  const actionsOf = useActionsOf();
  return actionsOf(panel);
}

/** The same for any panel, for a list of all of them. */
export function useActionsOf(): (panel: Panel) => readonly PanelAction[] {
  const t = useWords();
  const { place, panels, grid, shown, change } = usePanels();
  const nameOf = (panel: Panel) => t(nameIn(panel, place).title);

  return (panel) => {
    const { id, within } = panel;
    const moves = Sides.map((side) => ({
      id: `${id}.${side}`,
      label: t(MoveWords[side], { panel: nameOf(panel) }),
      run: () =>
        change({ _tag: "move", place, id, spot: { _tag: "along", side } }),
    }));
    const space = spaceOf(grid, id);
    const joins = panels
      .filter((other) => other !== panel && !space?.panels.includes(other.id))
      .filter((other) => spaceOf(shown, other.id))
      .map((other) => ({
        id: `${id}.with.${other.id}`,
        label: t("panel.join", { panel: nameOf(panel), host: nameOf(other) }),
        run: () =>
          change({
            ...{ _tag: "move", place, id },
            spot: { _tag: "with", panel: other.id },
          }),
      }));
    const host = panels.find((other) => other.id === within);
    const back =
      host && space && startsWithin(panel, panels)
        ? [
            {
              id: `${id}.back`,
              label: t("panel.putBack", {
                ...{ panel: nameOf(panel), host: nameOf(host) },
              }),
              run: () => change({ _tag: "putBack", place, id }),
            },
          ]
        : [];
    return [...back, ...moves, ...joins];
  };
}
