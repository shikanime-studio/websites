import type { StudioSearch } from "./StudioHeader";
import { useStudioWords } from "../../i18n/words";
import { SearchIcon } from "../icons/SearchIcon";
import { StudioIconButton } from "../icons/StudioIconButton";

/** Opens the search from the header. */
export function StudioSearchKey({ keys, onOpen }: StudioSearch) {
  const words = useStudioWords();
  return (
    <div className="studio-header__search">
      <StudioIconButton
        icon={<SearchIcon />}
        label={words.search}
        onClick={onOpen}
        size="sm"
        tooltip={
          keys === undefined
            ? words.search
            : words.searchWithKeys.replace("{keys}", () => keys)
        }
        variant="ghost"
      />
    </div>
  );
}
