import type { RenderPlugin } from "@shikanime-studio/images";
import { plugins } from "./plugins";

/** One kind of work each, with only the tools for it, in the order of work. */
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
export const hasSteps = (workspace: Workspace | undefined): boolean =>
  workspace === "color" || workspace === "effects";
