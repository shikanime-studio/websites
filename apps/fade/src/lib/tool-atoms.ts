import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { isCroppingAtom, isRetouchingAtom } from "./edits-atoms";
import { retouchActionAtom } from "./retouch-atoms";

/** What a phone has room for one at a time, in the order of its tabs. */
export const Tools = [
  "Adjust",
  "Crop",
  "Heal",
  "Overlays",
  "Presets",
  "More",
] as const;
export type Tool = (typeof Tools)[number];

/** The last tool taken that does not change what a finger on the photo does. */
const panelAtom = keepAlive(
  make<Exclude<Tool, "Crop" | "Heal"> | null>(null),
);

/**
 * The tool in hand on a phone, or null to look at the photo. Cropping and
 * healing are tools as long as they last, wherever they were started or ended.
 */
export const toolAtom = writable(
  (get): Tool | null => {
    if (get(isCroppingAtom)) return "Crop";
    if (get(isRetouchingAtom)) return "Heal";
    return get(panelAtom);
  },
  (ctx, tool: Tool | null) => {
    ctx.set(isCroppingAtom, tool === "Crop");
    if (ctx.get(isRetouchingAtom) !== (tool === "Heal")) {
      ctx.set(retouchActionAtom, { _tag: "toggle" });
    }
    ctx.set(panelAtom, tool === "Crop" || tool === "Heal" ? null : tool);
  },
);
