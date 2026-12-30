import { Schema } from "effect";

/** In which order the photos of a place are shown. */

export const OrderKeys = ["name", "date", "stars", "quality"] as const;
export type OrderKey = (typeof OrderKeys)[number];

export const OrderSchema = Schema.Struct({
  by: Schema.Literals(OrderKeys),
  /** From A to Z, the oldest, and the best first. Or the other way around. */
  direction: Schema.Literals(["usual", "reversed"]),
});
export type Order = typeof OrderSchema.Type;

export const ByName: Order = { by: "name", direction: "usual" };

/**
 * Puts a list that is in the order of its names in another one. `valueOf` says
 * what comes first by a smaller number, or nothing for what is always last.
 * What is the same stays in the order of names.
 */
export function inOrder<A>(
  items: readonly A[],
  direction: Order["direction"],
  valueOf: (item: A, index: number) => number | null,
): readonly A[] {
  const sign = direction === "usual" ? 1 : -1;
  return items
    .map((item, index) => ({ item, index, value: valueOf(item, index) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        return (
          Number(a.value === null) - Number(b.value === null) ||
          a.index - b.index
        );
      }
      return sign * (a.value - b.value) || a.index - b.index;
    })
    .map(({ item }) => item);
}
