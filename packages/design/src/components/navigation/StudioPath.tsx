import { useLinkComponent } from "@astryxdesign/core/Link";
import { useEffect, useRef } from "react";
import { useStudioWords } from "../../i18n/words";

export interface StudioPathLevel {
  href: string;
  label: string;
}

/**
 * The way back, on a line under the header: every page above this one, the
 * first one first, then this one. A page puts it before its `PageShell`. The
 * pages that the header leads to are at the top, and have none.
 */
export function StudioPath({
  levels,
  current,
}: {
  /** The pages above this one, the first page first. */
  levels: readonly StudioPathLevel[];
  /** The page itself. Left out until its name is known. */
  current?: string | undefined;
}) {
  const Link = useLinkComponent();
  const words = useStudioWords();
  const listRef = useRef<HTMLOListElement>(null);
  const way = [...levels.map(({ label }) => label), current].join("/");

  // Of a path wider than a phone, the end is what one needs.
  useEffect(() => {
    listRef.current?.scrollTo({ left: listRef.current.scrollWidth });
  }, [way]);

  return (
    <nav aria-label={words.path} className="studio-path">
      <ol className="studio-shell studio-path__levels" ref={listRef}>
        {levels.map(({ href, label }) => (
          <li className="studio-path__level" key={href}>
            <Link className="studio-path__link" href={href}>
              <span className="studio-path__name">{label}</span>
            </Link>
          </li>
        ))}
        {current ? (
          <li className="studio-path__level">
            <span aria-current="page" className="studio-path__name">
              {current}
            </span>
          </li>
        ) : null}
      </ol>
    </nav>
  );
}
