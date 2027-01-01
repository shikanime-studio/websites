import { crop } from "@shikanime-studio/images";
import { Schema } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import {
  isCroppingAtom,
  isReshapingAtom,
  isRetouchingAtom,
} from "../edits/edits-atoms";
import { pluginIdsAtom } from "../plugins/plugin-atoms";
import { retouchActionAtom } from "../retouch/retouch-atoms";
import { isForPhoto, OwnPlace } from "./workspaces";

/** What changes the meaning of a finger or a click on the photo. */
export const FrameToolSchema = Schema.Literals(["crop", "heal", "reshape"]);
export type FrameTool = typeof FrameToolSchema.Type;
export const isFrameTool = Schema.is(FrameToolSchema);

/**
 * The tool in hand, or null to look at the photo. Each of these lasts
 * until it is ended, wherever that is.
 */
export const frameToolAtom = writable(
  (get): FrameTool | null => {
    if (get(isCroppingAtom)) return "crop";
    if (get(isRetouchingAtom)) return "heal";
    return get(isReshapingAtom) ? "reshape" : null;
  },
  (ctx, tool: FrameTool | null) => {
    const canCrop = ctx.get(pluginIdsAtom).includes(crop.id);
    ctx.set(isCroppingAtom, tool === "crop" && canCrop);
    ctx.set(isReshapingAtom, tool === "reshape");
    if (ctx.get(isRetouchingAtom) !== (tool === "heal")) {
      ctx.set(retouchActionAtom, { _tag: "toggle" });
    }
  },
);

const currentAtom = keepAlive(make<string | undefined>(undefined));

/**
 * The workspace or the place on screen, as the address says; none while a phone
 * shows only the photo. The tools of Crop and Repair are put away on the way out.
 */
export const workspaceAtom = writable(
  (get) => get(currentAtom),
  (ctx, workspace: string | undefined) => {
    if (workspace !== OwnPlace && !isForPhoto(workspace))
      ctx.set(frameToolAtom, null);
    ctx.set(currentAtom, workspace);
  },
);

/**
 * Whether a photo is worked on, and not only looked at. A phone that shows only
 * the photo is still in Edit.
 */
export const isEditingAtom = make((get) => {
  const workspace = get(workspaceAtom);
  return workspace !== "library" && workspace !== "export";
});

/** Whether what leaves Fade is being set, which is a panel or a phone's sheet. */
export const isExportingAtom = keepAlive(make(false));
