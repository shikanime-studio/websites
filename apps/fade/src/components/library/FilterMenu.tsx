import { Popover } from "@astryxdesign/core/Popover";
import { useAtomValue } from "@effect/atom-react";
import { StudioIconButton } from "@shikanime-studio/design";
import { ListFilter } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { countBesides } from "../../lib/library/filter";
import { filterAtom } from "../../lib/library/shown-atoms";
import { FilterForm } from "./FilterForm";

/** Opens the filter, and says how much it asks for. */
export function FilterMenu() {
  const t = useWords();
  const count = countBesides(useAtomValue(filterAtom));
  return (
    <Popover
      alignment="end"
      content={<FilterForm />}
      label={t("filter")}
      width={300}
    >
      <StudioIconButton
        icon={
          <span aria-hidden className="relative">
            <ListFilter className="h-4 w-4" />
            {count > 0 && (
              <span className="bg-accent-bg text-on-accent absolute -top-2 -right-2 flex h-3.5 min-w-3.5 items-center justify-center rounded-full px-0.5 text-[10px] leading-none">
                {count}
              </span>
            )}
          </span>
        }
        label={count > 0 ? t("filter.with", { count }) : t("filter")}
        size="sm"
        variant="ghost"
      />
    </Popover>
  );
}
