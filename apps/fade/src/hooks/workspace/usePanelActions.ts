import type { Side } from "@shikanime-studio/design/tiles/grid";
import type { MessageKey } from "../../i18n/messages";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { Sides, spaceOf } from "@shikanime-studio/design/tiles/grid";
import { startsWithin } from "@shikanime-studio/design/tiles/panels";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { nameIn } from "../../lib/workspace/panel-atoms";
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

/** Where each panel can be moved to, in words, for who can't drag it. */
export function usePanelActions(): (panel: Panel) => readonly PanelAction[] {
  const t = useWords();
  const titleOf = useTitles();
  const { place, panels, grid, shown, change } = usePanels();
  const nameOf = (panel: Panel) => titleOf(nameIn(panel, place).title);

  return (panel) => {
    const { id, within } = panel;
    const moves = Sides.map((side) => ({
      id: `${id}.${side}`,
      label: t(MoveWords[side], { panel: nameOf(panel) }),
      run: () =>
        change({
          _tag: "move",
          place,
          ids: [id],
          spot: { _tag: "along", side },
        }),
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
            ...{ _tag: "move", place, ids: [id] },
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
