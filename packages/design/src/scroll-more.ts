/** What a row that scrolls has out of sight. */

interface Row {
  readonly scrollLeft: number;
  readonly clientWidth: number;
  readonly scrollWidth: number;
}

/** Less than this is lost to rounding. */
const Rounding = 1;

/** On which sides there is more, in words for `data-studio-more`. */
export function moreBeside({
  scrollLeft,
  clientWidth,
  scrollWidth,
}: Row): string {
  const after = scrollWidth - clientWidth - scrollLeft;
  return [
    ...(scrollLeft > Rounding ? ["before"] : []),
    ...(after > Rounding ? ["after"] : []),
  ].join(" ");
}
