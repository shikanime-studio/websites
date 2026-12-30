import type { MouseEvent } from "react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { Spot } from "@shikanime-studio/guide";
import * as Pages from "@shikanime-studio/guide/pages";
import { GuideAddress } from "../../guide/guide";
import { isPlain } from "../../guide/press";
import { WhatsNewAddress, WhatsNewPath } from "../../whats-new/change";

interface GuideListProps {
  /** The page that is open. */
  path: string;
  /** Called with the address that was pressed. */
  onOpen: (href: string) => void;
}

/**
 * Every page of the guide, under what it is about. The last one is what is new,
 * which has an address of its own.
 */
export function GuideList({ path, onOpen }: GuideListProps) {
  const words = useStudioWords();
  const itemOf = (page: string, label: string, href: string) => (
    <li key={page}>
      <a
        aria-current={page === path ? "page" : undefined}
        className="studio-guide__link"
        href={href}
        onClick={(event: MouseEvent) => {
          if (!isPlain(event)) return;
          event.preventDefault();
          onOpen(href);
        }}
      >
        {label}
      </a>
    </li>
  );
  return (
    <nav aria-label={words.guidePages} className="studio-guide__list">
      {Pages.groups.map(({ name, pages }) => (
        <section aria-label={name} key={pages[0]?.path}>
          {name && <p className="studio-label studio-guide__group">{name}</p>}
          <ul>
            {pages.map(({ path, label }) =>
              itemOf(path, label, Spot.toAddress(GuideAddress, { path })),
            )}
          </ul>
        </section>
      ))}
      <ul className="studio-guide__last">
        {itemOf(WhatsNewPath, words.whatsNew, WhatsNewAddress)}
      </ul>
    </nav>
  );
}
