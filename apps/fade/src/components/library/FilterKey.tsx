import { Button } from "@astryxdesign/core/Button";
import { spaceOf } from "@shikanime-studio/design/tiles/grid";
import { PanelLeft } from "lucide-react";
import { usePanels } from "../../hooks/workspace/usePanels";
import { useWords } from "../../i18n/messages";
import { FilterId } from "../../lib/workspace/panels";
import { FilterButton } from "./FilterButton";
import { FilterMenu } from "./FilterMenu";

/**
 * Opens the filter where there are panels: as a menu, or the panel that it was
 * made. While that is open, nothing is left for a key to do.
 */
export function FilterKey() {
  const t = useWords();
  const { place, panel, grid, isShown, change } = usePanels();
  const filter = panel(FilterId);
  if (filter && isShown(filter)) return null;
  if (spaceOf(grid, FilterId)) {
    return (
      <FilterButton
        onClick={() => change({ _tag: "reveal", place, id: FilterId })}
      />
    );
  }
  return (
    <FilterMenu>
      <div className="pt-3">
        <Button
          icon={<PanelLeft aria-hidden className="h-4 w-4" />}
          label={t("panel.pullOut", { panel: t("filter") })}
          onClick={() =>
            change({
              ...{ _tag: "move", place, ids: [FilterId] },
              spot: { _tag: "along", side: "left" },
            })
          }
          size="sm"
          variant="ghost"
          width="100%"
        />
      </div>
    </FilterMenu>
  );
}
