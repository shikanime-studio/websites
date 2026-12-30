import type { Space } from "../../lib/workspace/grid";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Minus } from "lucide-react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { usePanelsOf } from "../../hooks/workspace/usePanelsOf";
import { useWords } from "../../i18n/messages";
import { frontOf } from "../../lib/workspace/grid";
import { heldPanelAtom, nameIn } from "../../lib/workspace/panel-atoms";
import { PanelMenu } from "./PanelMenu";
import { PanelTab } from "./PanelTab";
import { PanelTitle } from "./PanelTitle";

/** The panel in front of a space, under its title and those of the others. */
export function PanelFrame({
  space,
  isWide,
}: {
  space: Space;
  isWide: boolean;
}) {
  const t = useWords();
  const { place, panel, change } = usePanels();
  const panels = usePanelsOf(space);
  const held = useAtomValue(heldPanelAtom);
  const front = panel(frontOf(space) ?? "");
  if (!front) return null;
  const title = t(nameIn(front, place).title);

  return (
    <section
      aria-label={title}
      data-panel={front.id}
      className={`flex h-full min-h-0 flex-col ${
        held?.id === front.id ? "opacity-50" : ""
      }`}
    >
      <header className="border-border flex h-7 shrink-0 items-stretch border-b">
        {panels.length === 1 ? (
          <PanelTitle panel={front} />
        ) : (
          <div role="tablist" className="flex min-w-0 flex-1">
            {panels.map((one) => (
              <PanelTab key={one.id} panel={one} isFront={one === front} />
            ))}
          </div>
        )}
        <PanelMenu panel={front} title={title} />
        <StudioIconButton
          icon={<Minus className="h-3.5 w-3.5" />}
          label={t("panel.hide", { panel: title })}
          size="sm"
          variant="ghost"
          onClick={() =>
            change({ _tag: "fold", place, ids: [front.id], isFolded: true })
          }
        />
      </header>
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <front.Show isWide={isWide} place={place} />
      </div>
    </section>
  );
}
