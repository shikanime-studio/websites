import type { showcasesAtom } from "../../rpc/client";
import { Carousel } from "@astryxdesign/core/Carousel";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { spacingVars } from "@astryxdesign/core/theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useWords } from "../../i18n/messages";
import { CardRowLoading } from "../cards/CardsLoading";
import { CardsOf } from "../cards/CardsOf";
import { ItemCard } from "../gallery/ItemCard";

const styles = stylex.create({
  // Runs out of a phone's screen, so that the next card can be seen.
  cards: {
    marginInlineEnd: {
      default: `calc(-1 * ${spacingVars["--spacing-4"]})`,
      "@media (min-width: 40rem)": "0",
    },
    width: {
      default: `calc(100% + ${spacingVars["--spacing-4"]})`,
      "@media (min-width: 40rem)": "100%",
    },
  },
});

/** Every card of one kind, in a row that scrolls sideways. */
export function CardRow({ atom }: { atom: typeof showcasesAtom }) {
  const t = useWords();
  return (
    <div className="flex w-full flex-col gap-6">
      <CardsOf atom={atom} loading={<CardRowLoading />}>
        {(cards) =>
          cards.length > 0 ? (
            <Carousel
              hasButtons={false}
              hasEdgeFade={false}
              xstyle={styles.cards}
            >
              {cards.map((card) => (
                <div
                  key={card.id}
                  className="w-70 min-w-70 sm:w-[320px] sm:min-w-[320px]"
                >
                  <ItemCard card={card} />
                </div>
              ))}
            </Carousel>
          ) : (
            <EmptyState
              title={t("featured.none")}
              description={t("featured.noneHint")}
            />
          )
        }
      </CardsOf>
    </div>
  );
}
