import type { Workspace } from "./workspaces";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { isCroppingAtom, isRetouchingAtom } from "./edits-atoms";
import { retouchActionAtom } from "./retouch-atoms";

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

const currentAtom = keepAlive(make<Workspace | undefined>(undefined));

/**
 * The workspace on screen, as the address says; none while a phone shows only
 * the photo. The tools of one workspace are put away on the way to another.
 */
export const workspaceAtom = writable(
  (get) => get(currentAtom),
  (ctx, workspace: Workspace | undefined) => {
    if (workspace !== "frame") ctx.set(frameToolAtom, null);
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
