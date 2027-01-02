import type { SearchedProps } from "@shikanime-studio/foundation/search";
import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import { useAtomValue } from "@effect/atom-react";
import { page } from "@shikanime-studio/foundation/pointing";
import { FullText } from "@shikanime-studio/std";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { CalendarDays, Package, Search, Smile, UserRound } from "lucide-react";
import { useArtistName } from "../../hooks/useArtistName";
import { useWords } from "../../i18n/messages";
import { opensInWindow } from "../../lib/card";
import { kindAtoms } from "../../lib/kind-atoms";
import { KINDS } from "../../lib/kinds";

const icons = {
  merchs: Package,
  events: CalendarDays,
  artists: UserRound,
  characters: Smile,
} as const;

/** What a card is from, what kind of thing it is, and where it is sold. */
const alsoOf = ({ category, conventions = [], series = [] }: Card): string =>
  [category, ...series, ...conventions]
    .flatMap((one) => (one ? [one.name] : []))
    .join(", ");

/** What the search finds in Reiya: its cards, and all that its server knows. */
export function SearchedCards({ children }: SearchedProps) {
  const t = useWords();
  const navigate = useNavigate();
  const artistName = useArtistName();
  const cards = {
    merchs: getOrElse(useAtomValue(kindAtoms.merchs), () => []),
    events: getOrElse(useAtomValue(kindAtoms.events), () => []),
    artists: getOrElse(useAtomValue(kindAtoms.artists), () => []),
    characters: getOrElse(useAtomValue(kindAtoms.characters), () => []),
  };
  /** A character opens over what the search shows. The rest has a page. */
  const open = ({ href, title }: Card) =>
    void navigate({
      href: opensInWindow(href)
        ? `/explore?${new URLSearchParams({ q: title, open: href })}`
        : href,
    });
  return children([
    ...KINDS.flatMap((kind) => {
      const Icon = icons[kind];
      return cards[kind].map((card) => ({
        ...{ id: `card:${card.href}`, group: t(`kind.${kind}`) },
        label: card.title,
        // An artist is their own maker.
        detail: kind === "artists" ? undefined : artistName(card.artist),
        text: FullText.read(alsoOf(card)),
        icon: <Icon />,
        isSearchedOnly: true,
        where: [page(card.href), page("/explore")],
        run: () => open(card),
      }));
    }),
    {
      ...{ id: "everywhere", group: t("nav.explore"), label: "" },
      icon: <Search />,
      where: [page("/explore")],
      run: () => void navigate({ to: "/explore", search: {} }),
      taking: (q) => ({
        label: t("search.everywhere", { query: q }),
        run: () => void navigate({ to: "/explore", search: { q } }),
      }),
    },
  ]);
}
