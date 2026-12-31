import type { MouseEvent } from "react";
import type { StudioSearch } from "./StudioHeader";
import { useStudioWords } from "../../i18n/words";
import { SearchIcon } from "../icons/SearchIcon";

/** Opens the search from the list behind the app's name, for a phone. */
export function StudioSearchLine({ onOpen }: StudioSearch) {
  const words = useStudioWords();
  const open = ({ currentTarget }: MouseEvent<HTMLElement>) => {
    currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
    onOpen();
  };
  return (
    <button className="studio-apps__link" onClick={open} type="button">
      <span className="studio-apps__icon">
        <SearchIcon />
      </span>
      {words.search}
    </button>
  );
}
