import type { ReadingPart } from "./reading";
import { useStudioWords } from "../../i18n/words";
import { closeList } from "./close-list";
import { listIds } from "./reading";
import { usePartOnShow } from "./usePartOnShow";

/** The parts of the page, the one on show with its light on. */
export function ReadingParts({ parts }: { parts: readonly ReadingPart[] }) {
  const words = useStudioWords();
  const onShow = usePartOnShow(parts);
  return (
    // The links in it are what is pressed, by mouse and by keyboard.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <nav
      aria-label={words.onThisPage}
      className="studio-reading__side studio-reading__side--parts"
      id={listIds.parts}
      onClick={closeList}
      popover="auto"
    >
      <p className="studio-label studio-reading__group">{words.onThisPage}</p>
      <ul className="studio-reading__list">
        {parts.map(({ depth, id, text }) => (
          <li key={id}>
            <a
              aria-current={id === onShow ? "true" : undefined}
              className="studio-reading__link"
              data-depth={depth}
              href={`#${id}`}
            >
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
