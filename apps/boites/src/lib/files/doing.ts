import type { Shown } from "./folder";
import { isOnlyHere } from "./addresses";

/** What is about to be done with a file or folder, in a window. */
export interface Doing {
  readonly what: "discard" | "move" | "rename";
  readonly entry: Shown;
}

/** The id that it has on every device, for the address. */
export const knownAs = ({ id, there = id }: Shown): string => there;

/** What an address asks to do with one of these. It can be gone by now. */
export function doingIn(
  asked: { readonly rename: string | null; readonly move: string | null },
  entries: readonly Shown[],
): Doing | null {
  const what = asked.rename === null ? "move" : "rename";
  const entry = entries.find((one) => knownAs(one) === asked[what]);
  // What only waits on this device can't be changed yet.
  return entry && !isOnlyHere(entry) ? { what, entry } : null;
}
