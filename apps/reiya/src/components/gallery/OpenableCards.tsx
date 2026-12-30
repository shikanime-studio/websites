import type { CardList } from "@shikanime-studio/reiya-sdk/contract";
import type { ComponentType } from "react";
import type { OpenableCardProps } from "./ItemCard";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useWindowInAddress } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { isConventionAddress } from "../../lib/conventions";
import { CardModal } from "../card-modal/CardModal";
import { GalleryItem } from "./GalleryColumns";
import { ItemCard } from "./ItemCard";

interface OpenableCardsProps {
  cards: CardList;
  /** What shows each card. */
  Show?: ComponentType<OpenableCardProps>;
  /** What to say where there are none. */
  none?: { title: string; description: string };
}

/**
 * Cards that open in a window, which the address keeps. A convention has a page
 * of its own, so its card leads there instead.
 */
export function OpenableCards({
  cards,
  Show = ItemCard,
  none,
}: OpenableCardsProps) {
  const t = useWords();
  const [opened, open] = useWindowInAddress("open");
  const selected = cards.find(
    ({ href }) => href === opened && !isConventionAddress(href),
  );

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
              onOpen={
                isConventionAddress(card.href)
                  ? undefined
                  : (event) => {
                      event.preventDefault();
                      open(card.href);
                    }
              }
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
