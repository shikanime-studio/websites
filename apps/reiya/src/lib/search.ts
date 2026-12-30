import type { Card, CardList } from "@shikanime-studio/reiya-sdk/contract";

/**
 * The cards whose title or artist holds what is searched for, in any case.
 * An item can also be in the showcase: it is found once, by its address, since
 * ids are only told apart by kind. Those that the server found come last, and
 * are not looked at again: it also knows other names of them.
 */
export function searchCards(
  cards: CardList,
  query: string,
  nameOf: (artist: Card["artist"]) => string,
  foundByServer: CardList = [],
): Card[] {
  const needle = query.toLowerCase();
  const found = new Map<string, Card>();
  for (const card of cards) {
    const isFound = [card.title, nameOf(card.artist)].some((text) =>
      text.toLowerCase().includes(needle),
    );
    if (isFound && !found.has(card.href)) found.set(card.href, card);
  }
  for (const card of foundByServer) {
    if (!found.has(card.href)) found.set(card.href, card);
  }
  return [...found.values()];
}
