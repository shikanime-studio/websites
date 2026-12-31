/** A page in the list of all. */
export interface ReadingPage {
  readonly href: string;
  /** Short: it stands in a narrow column. */
  readonly label: string;
  /** The pages that it is the way to, while one of them is open. */
  readonly below?: readonly ReadingPage[] | undefined;
}

/** Pages that are about the same. */
export interface ReadingGroup {
  /** Left out for pages that stand for themselves. */
  readonly name?: string | undefined;
  readonly pages: readonly ReadingPage[];
}

/** A title in the text, which a link can lead to. */
export interface ReadingPart {
  readonly id: string;
  readonly text: string;
  /** Its rank: 2 for a part of the page, 3 for one in it. */
  readonly depth: number;
}

/** The titles that the list of parts has: the page has the first by itself. */
export const listedParts = (parts: readonly ReadingPart[]) =>
  parts.filter(({ depth }) => depth === 2 || depth === 3);

/** The ids of the two lists, which the keys in the bar open. */
export const listIds = {
  pages: "studio-reading-pages",
  parts: "studio-reading-parts",
} as const;

/** What the list calls the page at an address, or nothing. */
export const labelAt = (
  groups: readonly ReadingGroup[],
  href: string,
): string | undefined => {
  const labelIn = (pages: readonly ReadingPage[]): string | undefined =>
    pages
      .map((page) =>
        page.href === href ? page.label : labelIn(page.below ?? []),
      )
      .find((label) => label !== undefined);
  return labelIn(groups.flatMap(({ pages }) => pages));
};
