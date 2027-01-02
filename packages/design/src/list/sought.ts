import { useEffect, useEffectEvent, useState } from "react";

/** How the things of a list are marked, for a search to find them by. */
export interface ListMark<Item> {
  /** The attribute on each. */
  readonly by: string;
  /** What it says on one of them. */
  readonly as: (item: Item) => string;
}

type Ask = (id: string) => void;
const asked = new Map<string, Set<Ask>>();

/** Has a list draw something that is out of sight, a moment later. */
export function seekInLists(by: string, id: string): void {
  for (const ask of asked.get(by) ?? []) ask(id);
}

function listen(by: string, ask: Ask) {
  const lists = asked.get(by) ?? new Set();
  asked.set(by, lists.add(ask));
  return () => {
    lists.delete(ask);
  };
}

/** The place of what was sought last in a list, if it is one of its things. */
export function useSoughtPlace<Item>(
  items: readonly Item[],
  mark: ListMark<Item> | undefined,
): number | null {
  const [sought, setSought] = useState<string | null>(null);
  const placeOf = (id: string) =>
    mark ? items.findIndex((item) => mark.as(item) === id) : -1;
  const ask = useEffectEvent((id: string) => {
    if (placeOf(id) >= 0) setSought(id);
  });
  const by = mark?.by;
  useEffect(
    () => (by === undefined ? undefined : listen(by, (id) => ask(id))),
    [by],
  );
  const place = sought === null ? -1 : placeOf(sought);
  return place < 0 ? null : place;
}
