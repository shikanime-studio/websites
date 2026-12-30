import { IconButton } from "@astryxdesign/core/IconButton";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { FunnelX } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { NoFilter } from "../../lib/library/filter";
import { filterAtom, hiddenCountAtom } from "../../lib/library/shown-atoms";

/** Beside a row of photos, that some are left out, and a way to get them back. */
export function FilterNotice() {
  const t = useWords();
  const count = useAtomValue(hiddenCountAtom);
  const setFilter = useAtomSet(filterAtom);
  if (count === 0) return null;
  const label = t("filter.showHidden", { count });
  return (
    <div className="bg-surface border-border flex shrink-0 items-center border-r px-1">
      <IconButton
        icon={<FunnelX aria-hidden className="h-4.5 w-4.5" />}
        label={label}
        onClick={() => setFilter(NoFilter)}
        size="sm"
        tooltip={label}
        variant="ghost"
      />
    </div>
  );
}
