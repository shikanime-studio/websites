import { useStudioWords } from "@shikanime-studio/design/i18n";
import { RouterLink } from "@shikanime-studio/design/router";
import { useEffect, useRef } from "react";
import { addressOf } from "../../lib/addresses";
import { docsPages } from "../../lib/pages";
import { namedTrailOf } from "../../lib/trail";

/**
 * The way back, as `StudioPath` of the design package, with keys for the lists
 * that have no room beside the page.
 */
export function PagePath({
  path: current,
  hasParts,
}: {
  /** The path of the page on show. */
  path: string;
  hasParts: boolean;
}) {
  const words = useStudioWords();
  const wayRef = useRef<HTMLOListElement>(null);
  // Of a path wider than a phone, the end is what one needs.
  useEffect(() => {
    wayRef.current?.scrollTo({ left: wayRef.current.scrollWidth });
  }, []);
  return (
    <div className="studio-path path">
      <nav aria-label={words.path} className="path__way">
        <ol className="studio-shell studio-path__levels" ref={wayRef}>
          {namedTrailOf(docsPages, current).map(({ path, label }) => (
            <li className="studio-path__level" key={path}>
              {path === current ? (
                <span aria-current="page" className="studio-path__name">
                  {label}
                </span>
              ) : (
                <RouterLink
                  className="studio-path__link"
                  href={addressOf(path)}
                >
                  <span className="studio-path__name">{label}</span>
                </RouterLink>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <button
        className="path__key path__key--pages"
        popoverTarget="pages"
        type="button"
      >
        Pages
      </button>
      {hasParts ? (
        <button
          className="path__key path__key--parts"
          popoverTarget="parts"
          type="button"
        >
          On this page
        </button>
      ) : null}
    </div>
  );
}
