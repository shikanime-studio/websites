import { useAtom, useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { FunnelX } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { countAsked, NoFilter } from "../../lib/library/filter";
import { filterAtom, hiddenCountAtom } from "../../lib/library/shown-atoms";

/** Beside a row of photos, that some are left out, and a way to get them back. */
export function FilterNotice() {
  const t = useWords();
  const count = useAtomValue(hiddenCountAtom);
  const [filter, setFilter] = useAtom(filterAtom);
  // It is there with the filter, and not only once a photo leaves for it: the
  // row would move then, just as someone marks its photos.
  if (countAsked(filter) === 0) return null;
  const label =
    count === 0 ? t("filter.clear") : t("filter.showHidden", { count });
  return (
    <div className="bg-surface border-border flex shrink-0 items-center border-r px-1">
      <StudioIconButton
        icon={<FunnelX aria-hidden className="h-4.5 w-4.5" />}
        isDisabled={count === 0}
        label={label}
        onClick={() => setFilter(NoFilter)}
        size="sm"
        variant="ghost"
      />
    </div>
  );
}
