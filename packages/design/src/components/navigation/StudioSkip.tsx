import type { MouseEvent } from "react";
import { useStudioWords } from "../../i18n/words";
import { PageId } from "./page-id";

/** Goes on with the keyboard from the page, and leaves the address as it is. */
function enterPage(event: MouseEvent) {
  const page = document.getElementById(PageId);
  if (!page) return;
  event.preventDefault();
  page.tabIndex = -1;
  page.focus();
}

/**
 * The first key of a page: past the header, to the page itself. It shows once
 * the keyboard reaches it.
 */
export function StudioSkip() {
  const words = useStudioWords();
  return (
    <a
      className="studio-key studio-skip"
      href={`#${PageId}`}
      onClick={enterPage}
    >
      {words.skipToPage}
    </a>
  );
}
