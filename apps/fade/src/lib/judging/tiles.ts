/** The columns that leave photos the most room in a box. */
export function columnsFor(
  count: number,
  { width, height }: { readonly width: number; readonly height: number },
): number {
  const sizeIn = (columns: number) =>
    Math.min(width / columns, height / Math.ceil(count / columns));
  return Array.from({ length: Math.max(1, count) }, (_, at) => at + 1).reduce(
    (best, columns) => (sizeIn(columns) > sizeIn(best) ? columns : best),
  );
}
