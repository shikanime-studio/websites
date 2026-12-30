import type { LinkIconName } from "./LinkIcon";
import { RouterLink } from "@shikanime-studio/design/router";
import { LinkIcon } from "./LinkIcon";

export interface ListedLink {
  readonly icon: LinkIconName;
  readonly name: string;
  readonly href: string;
}

export function LinkList({ links }: { links: readonly ListedLink[] }) {
  return (
    <ul className="studio-grid grid-cols-1">
      {links.map(({ icon, name, href }) => (
        <li key={href}>
          <RouterLink
            className="studio-cell flex-row items-center px-5 py-4"
            href={href}
          >
            <LinkIcon name={icon} />
            <span className="min-w-0 flex-1 font-medium wrap-anywhere">
              {name}
            </span>
            <span aria-hidden="true" className="studio-label">
              ↗
            </span>
          </RouterLink>
        </li>
      ))}
    </ul>
  );
}
