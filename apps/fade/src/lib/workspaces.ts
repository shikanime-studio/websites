import type { RenderPlugin } from "@shikanime-studio/images";
import { plugins } from "./plugins";

/**
 * One kind of work each, in the order of work. A phone shows them one at a
 * time. A window with room for more has two places, of which Edit holds several.
 */
export const Workspaces = [
  "library",
  "frame",
  "color",
  "effects",
  "export",
] as const;
export type Workspace = (typeof Workspaces)[number];

export const WorkspaceLabels: Readonly<Record<Workspace, string>> = {
  library: "Library",
  frame: "Frame",
  color: "Color",
  effects: "Effects",
  export: "Export",
};

/** Where one is in a window with room for panels. */
export const Places = ["library", "edit"] as const;
export type Place = (typeof Places)[number];

export const PlaceLabels: Readonly<Record<Place, string>> = {
  library: "Library",
  edit: "Edit",
};

/** What Edit holds, as groups of tools under each other. */
export const EditGroups = [
  "frame",
  "color",
  "effects",
] as const satisfies readonly Workspace[];
export type EditGroup = (typeof EditGroups)[number];

export const isEditGroup = (workspace: Workspace): workspace is EditGroup =>
  (EditGroups as readonly Workspace[]).includes(workspace);

export const placeOf = (workspace: Workspace | undefined): Place =>
  workspace === "library" ? "library" : "edit";

/** Where the settings of a module are. It is an effect unless it says. */
export function workspaceOf({
  kind,
  workspace = "effects",
}: Pick<RenderPlugin, "kind" | "workspace">): Workspace {
  if (kind === "frame" || kind === "lens") return "frame";
  return workspace;
}

export const modulesOf = (workspace: Workspace): readonly RenderPlugin[] =>
  plugins.filter((plugin) => workspaceOf(plugin) === workspace);

/** Whether the steps of the edit are shown, to choose which one is changed. */
export const hasSteps = (workspace: Workspace | Place | undefined): boolean =>
  workspace === "edit" || workspace === "color" || workspace === "effects";
