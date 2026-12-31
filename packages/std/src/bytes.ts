/**
 * Whether these hold the same bytes. A plain loop: with `every` the page stands
 * still for a tenth of a second at 20 MB.
 */
export function isSame(one: Uint8Array, other: Uint8Array): boolean {
  if (one.length !== other.length) return false;
  for (let at = 0; at < one.length; at++) {
    if (one[at] !== other[at]) return false;
  }
  return true;
}
