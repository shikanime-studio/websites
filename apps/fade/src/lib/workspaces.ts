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

const ColorModules: ReadonlySet<string> = new Set([
  "light",
  "curve",
  "color",
  "mixer",
  "colorTone",
]);

/** Where the settings of a module are. A new one is an effect until it is said. */
export function workspaceOf({
  id,
  kind,
}: Pick<RenderPlugin, "id" | "kind">): Workspace {
  if (kind === "frame" || kind === "lens") return "frame";
  return ColorModules.has(id) ? "color" : "effects";
}

export const modulesOf = (workspace: Workspace): readonly RenderPlugin[] =>
  plugins.filter((plugin) => workspaceOf(plugin) === workspace);

/** Whether the steps of the edit are shown, to choose which one is changed. */
export const hasSteps = (workspace: Workspace | undefined): boolean =>
  workspace === "color" || workspace === "effects";
