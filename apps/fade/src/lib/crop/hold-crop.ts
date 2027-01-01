import { writable } from "effect/reactivity/Atom";
import { middleAtom } from "../workspace/middle-atoms";
import { frameToolAtom } from "../workspace/workspace-atoms";

/** Puts the frame on the photo, where there is one to put it on. */
export const holdCropAtom = writable(
  () => null,
  (ctx, _: void) => {
    if (ctx.get(middleAtom) === "one" && ctx.get(frameToolAtom) !== "crop")
      ctx.set(frameToolAtom, "crop");
  },
);
