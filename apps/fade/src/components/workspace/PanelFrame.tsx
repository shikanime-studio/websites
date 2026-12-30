import type { Space } from "../../lib/workspace/grid";
import type { Box } from "../../lib/workspace/grid-boxes";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { Minus } from "lucide-react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { usePanelsOf } from "../../hooks/workspace/usePanelsOf";
import { useWords } from "../../i18n/messages";
import { useTitles } from "../../i18n/titles";
import { frontOf, holdsPreview } from "../../lib/workspace/grid";
import { heldPanelsAtom, nameIn } from "../../lib/workspace/panel-atoms";
import { Explain } from "../controls/Explain";
import { PanelTabs } from "./PanelTabs";

/** The panel in front of a space, under its tab and those of the others. */
export function PanelFrame({ space, box }: { space: Space; box: Box }) {
  const t = useWords();
  const titleOf = useTitles();
  const { place, panel, change } = usePanels();
  const panels = usePanelsOf(space);
  const held = useAtomValue(heldPanelsAtom);
  const front = panel(frontOf(space) ?? "");
  if (!front) return null;
  const title = titleOf(nameIn(front, place).title);
  // The page is about them, and says so already.
  const isWholePage =
    place === "library" && holdsPreview(space) && panels.length === 1;

  return (
    <section
      aria-label={title}
      data-panel={front.id}
      className={`flex h-full min-h-0 flex-col ${
        held?.ids.includes(front.id) ? "opacity-50" : ""
      }`}
    >
      {!isWholePage && (
        <header className="border-border flex h-7 shrink-0 items-stretch border-b">
          <PanelTabs panels={panels} front={front} width={box.width} />
          {/* In a group, each tool explains itself. */}
          {(front.within === undefined || front.only) && (
            <Explain id={front.only ?? front.id} name={title} />
          )}
          {!holdsPreview(space) && (
            <StudioIconButton
              icon={<Minus className="h-4 w-4" />}
              label={t("panel.hide", { panel: title })}
              size="sm"
              variant="ghost"
              onClick={() =>
                change({ _tag: "fold", place, ids: [front.id], isFolded: true })
              }
            />
          )}
        </header>
      )}
      <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
        <front.Show
          isWide={box.width > box.height}
          place={place}
          id={front.id}
        />
      </div>
    </section>
  );
}
