import type { ReadingPage } from "./reading";
import { useStudioWords } from "../../i18n/words";
import { RouterLink } from "../../router/RouterLink";

/** Under the text: the pages to read before and after it. */
export function ReadingAround({
  before,
  after,
}: {
  before: ReadingPage | undefined;
  after: ReadingPage | undefined;
}) {
  const words = useStudioWords();
  if (!before && !after) return null;
  return (
    <nav aria-label={words.readingAround} className="studio-reading__around">
      {before ? (
        <RouterLink
          className="studio-reading__next"
          href={before.href}
          rel="prev"
        >
          <span className="studio-label">{words.readingBefore}</span>
          {before.label}
        </RouterLink>
      ) : null}
      {after ? (
        <RouterLink
          className="studio-reading__next studio-reading__next--after"
          href={after.href}
          rel="next"
        >
          <span className="studio-label">{words.readingAfter}</span>
          {after.label}
        </RouterLink>
      ) : null}
    </nav>
  );
}
