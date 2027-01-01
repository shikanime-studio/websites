import type { CardList, Category } from "@shikanime-studio/reiya-sdk/contract";
import { ToggleButton } from "@astryxdesign/core/ToggleButton";
import { useMerchFilter } from "../../hooks/useMerchFilter";
import { useWords } from "../../i18n/messages";
import { merchsAtom } from "../../rpc/client";
import { GalleryLoading } from "../cards/CardsLoading";
import { CardsOf } from "../cards/CardsOf";
import { GalleryColumns } from "../gallery/GalleryColumns";
import { OpenableCards } from "../gallery/OpenableCards";
import { CategoryChoice } from "./CategoryChoice";
import { FilterChoice } from "./FilterChoice";

interface MerchShelfProps {
  categories: readonly (typeof Category)["Type"][];
}

/** All merch, and what narrows it down. */
export function MerchShelf({ categories }: MerchShelfProps) {
  return (
    <CardsOf atom={merchsAtom} loading={<GalleryLoading />}>
      {(cards) => <Shelf cards={cards} categories={categories} />}
    </CardsOf>
  );
}

function Shelf({ cards, categories }: MerchShelfProps & { cards: CardList }) {
  const t = useWords();
  const { choices, filter, found, show } = useMerchFilter(cards, categories);
  return (
    <div className="flex flex-col gap-4">
      <CategoryChoice
        categories={categories}
        chosen={filter.category}
        onChoose={show.category}
      />
      <div className="scrollbar-hide flex items-center gap-2 overflow-x-auto p-1">
        <FilterChoice
          any={t("filter.anyConvention")}
          choices={choices.conventions}
          chosen={filter.convention}
          label={t("filter.convention")}
          onChoose={show.convention}
        />
        <FilterChoice
          any={t("filter.anySeries")}
          choices={choices.series}
          chosen={filter.series}
          label={t("filter.series")}
          onChoose={show.series}
        />
        <ToggleButton
          isPressed={filter.stock === "available"}
          label={t("card.available")}
          onPressedChange={(isPressed) =>
            show.stock(isPressed ? "available" : null)
          }
        />
      </div>
      <GalleryColumns>
        <OpenableCards
          cards={found}
          {...(cards.length === 0 && { none: { title: t("featured.none") } })}
        />
      </GalleryColumns>
    </div>
  );
}
