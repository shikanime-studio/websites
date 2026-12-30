import { useAtom } from "@effect/atom-react";
import { filterIn, filterText } from "../../lib/library/filter-text";
import { filterAtom } from "../../lib/library/shown-atoms";
import { useFollowed } from "../useFollowed";

/** What the Library leaves out in the address, but for a name that is typed. */
export function useFilterInAddress() {
  const [filter, setFilter] = useAtom(filterAtom);
  useFollowed({
    part: "only",
    shown: filterText(filter),
    isKnown: (asked) => filterText(filterIn(asked)) === asked,
    show: (asked) => setFilter({ ...filterIn(asked), name: filter.name }),
  });
}
