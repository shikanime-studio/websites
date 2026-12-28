import type { ComponentType } from "react";
import type { CardList } from "../../rpc/contract";
import type { OpenableCardProps } from "./ItemCard";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { CardModal } from "../card-modal/CardModal";
import { EmptyState } from "../pages/EmptyState";
import { GalleryItem } from "./GalleryColumns";
import { ItemCard } from "./ItemCard";

interface OpenableCardsProps {
  cards: CardList;
  /** What shows each card. */
  Show?: ComponentType<OpenableCardProps>;
  /** What to say where there are none. */
  none?: { title: string; description: string };
}

/** Cards that open in a window, which the address keeps. */
export function OpenableCards({
  cards,
  Show = ItemCard,
  none,
}: OpenableCardsProps) {
  const t = useWords();
  const [opened, open] = useWindowInAddress("open");
  const selected = cards.find((card) => card.href === opened);

  return (
    <>
      {cards.length === 0 ? (
        <div className="w-full [column-span:all]">
          <EmptyState
            title={none?.title ?? t("search.none")}
            description={none?.description ?? t("search.noneHint")}
          />
        </div>
      ) : (
        cards.map((card) => (
          <GalleryItem key={card.href}>
            <Show
              card={card}
              onOpen={(event) => {
                event.preventDefault();
                open(card.href);
              }}
            />
          </GalleryItem>
        ))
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
