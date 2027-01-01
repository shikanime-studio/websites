import type { FrameTool } from "./workspace-atoms";
import { writable } from "effect/reactivity/Atom";
import { middleAtom } from "./middle-atoms";
import { frameToolAtom } from "./workspace-atoms";

/** What is in hand once a group or a tool is open: nothing has to start it. */
const InHand: Readonly<Partial<Record<string, FrameTool>>> = {
  ...{ frame: "crop", crop: "crop" },
  ...{ retouch: "heal", heal: "heal", reshape: "reshape" },
};

export const frameToolOf = (opened: string): FrameTool | null =>
  InHand[opened] ?? null;

/** Takes what is worked with there, where there is one photo to use it on. */
export const holdForAtom = writable(
  () => null,
  (ctx, opened: string) => {
    const tool = frameToolOf(opened);
    if (tool !== null && ctx.get(middleAtom) !== "one") return;
    if (ctx.get(frameToolAtom) !== tool) ctx.set(frameToolAtom, tool);
  },
);
