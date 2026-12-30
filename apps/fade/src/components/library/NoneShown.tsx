import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomSet } from "@effect/atom-react";
import { ListFilter } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { NoFilter } from "../../lib/library/filter";
import { filterAtom } from "../../lib/library/shown-atoms";

/** There are photos, but none that the filter asks for. */
export function NoneShown() {
  const t = useWords();
  const setFilter = useAtomSet(filterAtom);
  return (
    <EmptyState
      title={t("filter.noneShown")}
      icon={<ListFilter className="h-16 w-16 opacity-30" />}
      actions={
        <Button
          label={t("filter.clear")}
          onClick={() => setFilter(NoFilter)}
          variant="primary"
        />
      }
    />
  );
}
