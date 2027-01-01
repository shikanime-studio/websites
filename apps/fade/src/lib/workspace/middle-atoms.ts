import type { Middle } from "./middle-address";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { frameToolAtom } from "./workspace-atoms";

const currentAtom = keepAlive(make<Middle>("all"));

/**
 * What the middle shows now, as the address says. The other pages of Fade lead
 * back to it. What works on a photo itself,
 * such as the crop, is put away with it.
 */
export const middleAtom = writable(
  (get) => get(currentAtom),
  (ctx, middle: Middle) => {
    if (middle === "all") ctx.set(frameToolAtom, null);
    ctx.set(currentAtom, middle);
  },
);
