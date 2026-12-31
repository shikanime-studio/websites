import type { Panel } from "../../lib/workspace/panel-atoms";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTiles } from "@shikanime-studio/design/tiles";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useTitles } from "../../i18n/titles";
import {
  heldToolAtom,
  nameIn,
  placedAtom,
} from "../../lib/workspace/panel-atoms";
import { Explain } from "../controls/Explain";

/** The preview, and the panels around it. */
export function PanelArea() {
  const titleOf = useTitles();
  const { place, panels, panel, shown, isFolded, change } = usePanels();
  const heldTool = useAtomValue(heldToolAtom);
  const tell = useAtomSet(placedAtom);
  const tileOf = (one: Panel) => {
    const { title, icon: Icon } = nameIn(one, place);
    return { ...one, name: titleOf(title), icon: <Icon aria-hidden /> };
  };
  return (
    <StudioTiles
      panels={panels.map(tileOf)}
      grid={shown}
      onChange={(next) => change({ ...next, place })}
      renderPanel={(id, { isWide }) => {
        const Show = panel(id)?.Show;
        return Show && <Show id={id} isWide={isWide} place={place} />;
      }}
      renderAside={(id) => {
        const one = panel(id);
        return one && <ExplainPanel panel={one} place={place} />;
      }}
      startsFolded={isFolded}
      mark={heldTool?.to?.mark}
      onPlaced={tell}
    />
  );
}

/** What the panel is for. In a group, each tool explains itself. */
function ExplainPanel({ panel, place }: { panel: Panel; place: string }) {
  const titleOf = useTitles();
  const { id, within, only } = panel;
  if (within !== undefined && !only) return null;
  return <Explain id={only ?? id} name={titleOf(nameIn(panel, place).title)} />;
}
