import type { Card, CardList } from "@shikanime-studio/reiya-sdk/contract";

/** What someone looks for among the merch. What is left out is not looked at. */
export interface MerchFilter {
  /** The id of a kind of merch. */
  readonly category?: string | undefined;
  /** The slug of a convention where its maker has a booth. */
  readonly convention?: string | undefined;
  /** The id of a work. */
  readonly series?: string | undefined;
  readonly stock?: "available" | undefined;
}

export interface Choice {
  readonly value: string;
  readonly label: string;
}

const conventionsOf = ({ conventions = [] }: Card) =>
  conventions.map(({ slug, name }) => ({ value: slug, label: name }));

const seriesOf = ({ series = [] }: Card) =>
  series.map(({ id, name }) => ({ value: id, label: name }));

/** Each once, by name. */
const choicesIn = (
  cards: CardList,
  choicesOf: (card: Card) => readonly Choice[],
): Choice[] =>
  [
    ...new Map(
      cards.flatMap(choicesOf).map((choice) => [choice.value, choice]),
    ).values(),
  ].sort((a, b) => a.label.localeCompare(b.label));

/** The conventions and works that some merch has, so that each finds any. */
export const choicesOf = (cards: CardList) => ({
  conventions: choicesIn(cards, conventionsOf),
  series: choicesIn(cards, seriesOf),
});

const has = (choices: readonly Choice[], wanted: string) =>
  choices.some(({ value }) => value === wanted);

/** The merch that has all that is looked for, in the order it came. */
export const filterMerch = (
  cards: CardList,
  { category, convention, series, stock }: MerchFilter,
): CardList =>
  cards.filter(
    (card) =>
      (category === undefined || card.category?.id === category) &&
      (convention === undefined || has(conventionsOf(card), convention)) &&
      (series === undefined || has(seriesOf(card), series)) &&
      (stock === undefined || card.status === "OPEN"),
  );

/** An older address may ask for what is gone. That is then not looked at. */
export const knownOnly = (
  filter: MerchFilter,
  known: {
    readonly categories: readonly { readonly id: string }[];
  } & ReturnType<typeof choicesOf>,
): MerchFilter => {
  const { category, convention, series, stock } = filter;
  return {
    category: known.categories.some(({ id }) => id === category)
      ? category
      : undefined,
    convention:
      convention !== undefined && has(known.conventions, convention)
        ? convention
        : undefined,
    series:
      series !== undefined && has(known.series, series) ? series : undefined,
    stock,
  };
};
