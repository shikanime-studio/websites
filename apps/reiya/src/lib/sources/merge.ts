/**
 * What a row should say, from what it says now, what its source said before and
 * what it says today. Whoever changed the row by hand knew better: that stays.
 */
export const mergeValue = <A>(now: A, before: A, today: A): A =>
  now === before ? today : now;

/**
 * Which links a source added and which it took back. The others are left as
 * they are, so one made or removed by hand stays so.
 */
export function mergeLinks<A>(
  before: readonly A[],
  today: readonly A[],
): { readonly added: readonly A[]; readonly removed: readonly A[] } {
  const had = new Set(before);
  const has = new Set(today);
  return {
    added: [...has].filter((link) => !had.has(link)),
    removed: [...had].filter((link) => !has.has(link)),
  };
}
