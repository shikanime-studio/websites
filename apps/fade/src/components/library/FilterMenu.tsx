import { Button } from "@astryxdesign/core/Button";
import { Popover } from "@astryxdesign/core/Popover";
import { useAtomValue } from "@effect/atom-react";
import { ListFilter } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { countAsked } from "../../lib/library/filter";
import { filterAtom } from "../../lib/library/shown-atoms";
import { FilterForm } from "./FilterForm";

/** Opens the filter, and says how much it asks for. */
export function FilterMenu() {
  const t = useWords();
  const count = countAsked(useAtomValue(filterAtom));
  return (
    <Popover
      alignment="start"
      content={<FilterForm />}
      label={t("filter")}
      width={300}
    >
      <Button
        icon={<ListFilter aria-hidden className="h-4 w-4" />}
        label={count > 0 ? t("filter.with", { count }) : t("filter")}
        size="sm"
        variant={count > 0 ? "secondary" : "ghost"}
      />
    </Popover>
  );
}
