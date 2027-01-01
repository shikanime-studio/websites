import type { CardList, Category } from "@shikanime-studio/reiya-sdk/contract";
import { useViewInAddress } from "@shikanime-studio/design/router";
import { choicesOf, filterMerch, knownOnly } from "../lib/merch-filter";

/** What is looked for among the merch, which the address keeps. */
export function useMerchFilter(
  cards: CardList,
  categories: readonly (typeof Category)["Type"][],
) {
  const [category, showCategory] = useViewInAddress("category");
  const [convention, showConvention] = useViewInAddress("convention");
  const [series, showSeries] = useViewInAddress("series");
  const [stock, showStock] = useViewInAddress("stock");
  const choices = choicesOf(cards);
  const filter = knownOnly(
    {
      category: category ?? undefined,
      convention: convention ?? undefined,
      series: series ?? undefined,
      stock: stock === "available" ? stock : undefined,
    },
    { categories, ...choices },
  );
  return {
    choices,
    filter,
    found: filterMerch(cards, filter),
    show: {
      category: showCategory,
      convention: showConvention,
      series: showSeries,
      stock: showStock,
    },
  };
}
