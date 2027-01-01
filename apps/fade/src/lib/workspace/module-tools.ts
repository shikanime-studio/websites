import type { RenderPlugin } from "@shikanime-studio/images";
import type { JoinedTool } from "./joined-tools";
import type { Workspace } from "./workspaces";
import { joinedWith, orderOf } from "./joined-tools";
import { ModuleOrder } from "./tools";
import { workspaceOf } from "./workspaces";

/** What a tool sets: one module, or some that change the same thing. */
export type OfModules =
  | { readonly _tag: "one"; readonly module: RenderPlugin }
  | {
      readonly _tag: "joined";
      readonly joined: JoinedTool;
      /** Those of its modules that are on. */
      readonly parts: readonly RenderPlugin[];
    };

interface PlacedModules {
  readonly id: string;
  readonly order: number;
  readonly workspaces: readonly Workspace[];
  readonly tool: OfModules;
}

/** The modules of a joined tool that are on, in its own order. */
const partsOf = (
  { parts }: JoinedTool,
  modules: readonly RenderPlugin[],
): readonly RenderPlugin[] =>
  parts.flatMap((id) => modules.find((module) => module.id === id) ?? []);

function toolWith(
  module: RenderPlugin,
  modules: readonly RenderPlugin[],
): OfModules | undefined {
  const joined = joinedWith(module.id);
  if (!joined) return { _tag: "one", module };
  const parts = partsOf(joined, modules);
  // The first that is on stands for all of them.
  return parts[0] === module ? { _tag: "joined", joined, parts } : undefined;
}

/** The tools of the modules that are on. A crop has one of its own. */
export const placedModules = (
  modules: readonly RenderPlugin[],
): readonly PlacedModules[] =>
  modules
    .filter(({ kind }) => kind !== "frame")
    .flatMap((module, _, all): readonly PlacedModules[] => {
      const tool = toolWith(module, all);
      if (!tool) return [];
      const id = tool._tag === "joined" ? tool.joined.id : module.id;
      const order = ModuleOrder + orderOf(id);
      return [{ id, order, workspaces: [workspaceOf(module)], tool }];
    });
