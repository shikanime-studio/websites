import type { CardList } from "@shikanime-studio/reiya-sdk/contract";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioLongList } from "@shikanime-studio/design/list";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { opensInWindow } from "../../lib/card";
import { sheetsOf } from "../../lib/gallery";
import { CardModal } from "../card-modal/CardModal";
import { GalleryColumns, GalleryItem } from "./GalleryColumns";
import { ItemCard } from "./ItemCard";

interface OpenableCardsProps {
  cards: CardList;
  /** What to say where there are none. */
  none?: { title: string };
}

function Sheets({
  cards,
  onOpen,
}: {
  cards: CardList;
  onOpen: (href: string) => void;
}) {
  return (
    <StudioLongList
      as="div"
      drawing={{ whole: 1 }}
      items={sheetsOf(cards)}
      keyOf={(_, index) => `${index}`}
    >
      {(sheet, place) => (
        <div {...place} className="flow-root">
          <GalleryColumns>
            {sheet.map((card) => (
              <GalleryItem key={card.href}>
                <ItemCard
                  card={card}
                  onOpen={
                    opensInWindow(card.href)
                      ? (event) => {
                          event.preventDefault();
                          onOpen(card.href);
                        }
                      : undefined
                  }
                />
              </GalleryItem>
            ))}
          </GalleryColumns>
        </div>
      )}
    </StudioLongList>
  );
}

/**
 * Cards that lead to a page of their own. A character has none, and opens in a
 * window that the address keeps.
 */
export function OpenableCards({ cards, none }: OpenableCardsProps) {
  const t = useWords();
  const [opened, open] = useWindowInAddress("open");
  const selected = cards.find(
    ({ href }) => href === opened && opensInWindow(href),
  );

  return (
    <>
      {cards.length === 0 ? (
        <EmptyState
          title={none ? none.title : t("search.none")}
          {...(!none && { description: t("search.noneHint") })}
        />
      ) : (
        <Sheets cards={cards} onOpen={open} />
      )}
      {selected && (
        <CardModal
          card={selected}
          onClose={() => {
            open(null);
          }}
        />
      )}
    </>
  );
}
