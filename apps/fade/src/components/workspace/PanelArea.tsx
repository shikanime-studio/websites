import type { TileTrouble } from "@shikanime-studio/design/tiles";
import type { Title } from "../../i18n/titles";
import type { Panel } from "../../lib/workspace/panel-atoms";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { StudioTiles } from "@shikanime-studio/design/tiles";
import { PreviewId } from "@shikanime-studio/design/tiles/panels";
import { useTroublesIn } from "../../hooks/troubles/useTroublesIn";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useToolGroups } from "../../hooks/workspace/useToolGroups";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { inOneText } from "../../lib/troubles/troubles";
import { heldToolAtom, placedAtom } from "../../lib/workspace/panel-atoms";
import { ToolsId } from "../../lib/workspace/panels";
import { Explain } from "../controls/Explain";
import { GroupTabs } from "../groups/GroupTabs";
import { TroubleList } from "../troubles/TroubleList";

const groupTabs = (isFront: boolean) => <GroupTabs isFront={isFront} />;

/** What the tile of a panel tells of it. The photos tell it in their bar. */
function useTileTrouble() {
  const troublesIn = useTroublesIn();
  return (id: string): TileTrouble | undefined => {
    const troubles = troublesIn(id);
    if (troubles.length === 0) return undefined;
    const told = troubles.filter((one) => !one.isToldThere);
    return {
      said: inOneText(troubles),
      notice: id !== PreviewId && told.length > 0 && (
        <TroubleList troubles={told} />
      ),
    };
  };
}

/** The preview, and the panels around it. */
export function PanelArea() {
  const titleOf = useTitles();
  const { place, panels, panel, shown, isFolded, change, nameOf, hasUse } =
    usePanels();
  const { inside } = useToolGroups();
  const t = useWords();
  const heldTool = useAtomValue(heldToolAtom);
  const tell = useAtomSet(placedAtom);
  const troubleOf = useTileTrouble();
  const tileOf = (one: Panel) => {
    const { title, icon: Icon } = nameOf(one);
    return {
      ...{ ...one, name: titleOf(title), icon: <Icon aria-hidden /> },
      // Once all groups are pulled out, the step is left under its own name.
      ...(one.id === ToolsId && inside.length > 0 && { tabs: groupTabs }),
      trouble: troubleOf(one.id),
    };
  };
  return (
    <StudioTiles
      panels={panels.map(tileOf)}
      grid={shown}
      onChange={(next) => change({ ...next, place })}
      renderPanel={(id, { isWide }) => {
        const one = panel(id);
        if (!one) return null;
        if (!hasUse(one)) {
          return <EmptyState title={t("panel.nothing")} isCompact />;
        }
        return <one.Show id={id} isWide={isWide} place={place} />;
      }}
      renderAside={(id) => {
        const one = panel(id);
        return one && <ExplainPanel panel={one} title={nameOf(one).title} />;
      }}
      startsFolded={isFolded}
      mark={heldTool?.to?.mark}
      onPlaced={tell}
    />
  );
}

/** What the panel is for. In a group, each tool explains itself. */
function ExplainPanel({ panel, title }: { panel: Panel; title: Title }) {
  const titleOf = useTitles();
  const { id, within, only } = panel;
  if (within !== undefined && !only) return null;
  return <Explain id={only ?? id} name={titleOf(title)} />;
}
