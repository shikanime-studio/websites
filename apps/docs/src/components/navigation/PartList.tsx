import type { Markdown } from "@shikanime-studio/markdown";
import { usePartOnShow } from "../../hooks/usePartOnShow";

/** The parts of the page, the one on show with its light on. */
export function PartList({ parts }: { parts: readonly Markdown.Heading[] }) {
  const onShow = usePartOnShow(parts);
  return (
    <nav
      aria-label="On this page"
      className="docs__side docs__parts"
      id="parts"
      popover="auto"
    >
      <p className="studio-label docs__label">On this page</p>
      <ul>
        {parts.map(({ depth, id, text }) => (
          <li key={id}>
            <a
              aria-current={id === onShow ? "true" : undefined}
              className={
                depth === 3 ? "docs__part docs__part--deep" : "docs__part"
              }
              href={`#${id}`}
              onClick={({ currentTarget }) => {
                currentTarget
                  .closest<HTMLElement>(":popover-open")
                  ?.hidePopover();
              }}
            >
              {text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
