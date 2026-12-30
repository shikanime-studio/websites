import { Tab, TabList } from "@astryxdesign/core/TabList";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { viewOf, Views, withView } from "../../lib/library/filter";
import { filterAtom, viewCountsAtom } from "../../lib/library/shown-atoms";

/** All photos, or those that were marked or edited, with how many there are. */
export function ViewTabs() {
  const t = useWords();
  const [filter, setFilter] = useAtom(filterAtom);
  const counts = useAtomValue(viewCountsAtom);
  return (
    <TabList
      aria-label={t("view")}
      size="sm"
      value={viewOf(filter)}
      onChange={(chosen) => {
        const view = Views.find((one) => one === chosen);
        if (view) setFilter(withView(filter, view));
      }}
    >
      {counts.map(({ view, count }) => (
        <Tab
          key={view}
          value={view}
          label={t(`view.${view}`)}
          // With room for two digits, a photo more moves no other tab.
          endContent={
            <span className="min-w-[2ch] text-xs tabular-nums opacity-70">
              {count}
            </span>
          }
        />
      ))}
    </TabList>
  );
}
