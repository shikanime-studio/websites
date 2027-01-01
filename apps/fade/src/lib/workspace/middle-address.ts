import type { Workspace } from "./workspaces";

/** What the middle of a project shows: all its photos, or the one opened. */
export const Middles = ["all", "one"] as const;
export type Middle = (typeof Middles)[number];

/** Where the address says nothing: what is for all photos starts with them. */
const usualMiddle = (workspace: string | undefined): Middle =>
  workspace === ("library" satisfies Workspace) ? "all" : "one";

export const middleAt = (
  workspace: string | undefined,
  asked: Middle | undefined,
): Middle => asked ?? usualMiddle(workspace);

/** What the address says of it, which is nothing where it goes without. */
export const askedMiddle = (
  workspace: string | undefined,
  middle: Middle,
): Middle | undefined =>
  middle === usualMiddle(workspace) ? undefined : middle;
