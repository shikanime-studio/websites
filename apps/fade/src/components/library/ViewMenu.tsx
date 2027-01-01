import {
  DropdownMenu,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@astryxdesign/core/DropdownMenu";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { viewOf, Views, withView } from "../../lib/library/filter";
import { filterAtom, viewCountsAtom } from "../../lib/library/shown-atoms";

/** All photos, or those that were marked or edited, with how many there are. */
export function ViewMenu() {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  const counts = useAtomValue(viewCountsAtom);
  const shown = viewOf(filter);
  const count = counts.find(({ view }) => view === shown)?.count ?? 0;
  return (
    <DropdownMenu
      button={{
        label: t("view.of", { view: t(`view.${shown}`), count }),
        ...{ size: "sm", variant: "ghost", tooltip: t("view") },
      }}
      menuWidth={220}
    >
      <DropdownMenuRadioGroup
        label={t("view")}
        value={shown}
        onChange={(chosen) => {
          const view = Views.find((one) => one === chosen);
          if (view) setFilter(withView(filter, view));
        }}
      >
        {counts.map(({ view, count: held }) => (
          <DropdownMenuRadioItem
            key={view}
            value={view}
            label={t("view.of", { view: t(`view.${view}`), count: held })}
          />
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenu>
  );
}
