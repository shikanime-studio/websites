import type { LinkIconName } from "./LinkIcon";
import { StudioLeaving } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { LinkIcon } from "./LinkIcon";

export interface ListedLink {
  readonly icon: LinkIconName;
  readonly name: string;
  readonly href: string;
  /** A line under its name, such as when a sortie is. */
  readonly note?: string | undefined;
  /** What the link is worth to search engines, for one that anyone can write. */
  readonly rel?: string;
}

export function LinkList({ links }: { links: readonly ListedLink[] }) {
  return (
    <ul className="studio-grid grid-cols-1">
      {links.map(({ icon, name, href, note, rel }) => (
        <li key={href}>
          <RouterLink
            className="studio-cell flex-row items-center px-5 py-4"
            href={href}
            rel={rel}
          >
            <LinkIcon name={icon} />
            <span className="flex min-w-0 flex-1 flex-col wrap-anywhere">
              <span className="font-medium">{name}</span>
              {note ? (
                <span className="text-sm text-secondary">{note}</span>
              ) : null}
            </span>
            <StudioLeaving to={href} />
          </RouterLink>
        </li>
      ))}
    </ul>
  );
}
