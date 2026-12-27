import type { Place, Workspace } from "./workspaces";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { isCroppingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { retouchActionAtom } from "../retouch/retouch-atoms";

/** What changes the meaning of a finger or a click on the photo. */
export type FrameTool = "crop" | "heal";

/**
 * The tool in hand, or null to look at the photo. Cropping and healing last
 * until they are ended, wherever that is.
 */
export const frameToolAtom = writable(
  (get): FrameTool | null => {
    if (get(isCroppingAtom)) return "crop";
    return get(isRetouchingAtom) ? "heal" : null;
  },
  (ctx, tool: FrameTool | null) => {
    ctx.set(isCroppingAtom, tool === "crop");
    if (ctx.get(isRetouchingAtom) !== (tool === "heal")) {
      ctx.set(retouchActionAtom, { _tag: "toggle" });
    }
  },
);

const currentAtom = keepAlive(make<Workspace | Place | undefined>(undefined));

/**
 * The workspace or the place on screen, as the address says; none while a phone
 * shows only the photo. The tools of Frame are put away on the way out.
 */
export const workspaceAtom = writable(
  (get) => get(currentAtom),
  (ctx, workspace: Workspace | Place | undefined) => {
    if (workspace !== "frame" && workspace !== "edit") ctx.set(frameToolAtom, null);
    ctx.set(currentAtom, workspace);
  },
);

const shownToolsAtom = keepAlive(
  make<Partial<Readonly<Record<Workspace, string>>>>({}),
);

/** Which tool of each workspace a phone shows: the last one taken there. */
export const shownToolAtom = writable(
  (get) => get(shownToolsAtom),
  (ctx, { workspace, tool }: { workspace: Workspace; tool: string }) => {
    ctx.set(shownToolsAtom, { ...ctx.get(shownToolsAtom), [workspace]: tool });
  },
);
