import type { RenderPlugin } from "@shikanime-studio/images";
import type { OpenList } from "@shikanime-studio/plugins";
import type { ReactNode } from "react";
import type { MessageKey } from "../../i18n/messages";
import type { FileItem } from "../photos/fs";
import type { EditGroup, Workspace } from "./workspaces";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";
import { keepAlive, make } from "effect/reactivity/Atom";
import { hasSteps } from "./workspaces";

/** A tool that stands on its own, wherever it is put. */
export interface Tool {
  readonly id: string;
  /** Its words, or the module that it is for. */
  readonly label: MessageKey | RenderPlugin;
  /** Where it is, in each of them once. */
  readonly workspaces: readonly Workspace[];
  /** Lower ones are above higher ones. The modules are at `ModuleOrder`. */
  readonly order: number;
  /** Whether it is for an overlay, and has nothing to change in a split. */
  readonly isForLayer?: boolean;
  /** Whether it is for a step with a mask, and the photo has it elsewhere. */
  readonly isForMask?: boolean;
  /** Whether a wide window has a panel for it, and no need of it here. */
  readonly isForPhone?: boolean;
  /** The rendering module that it is no use without. */
  readonly module?: string;
  /** Whether it is only for who connected a drive. */
  readonly isForDrive?: boolean;
  /** Whether it has something to say of this file. Without it, always. */
  readonly isFor?: (fileItem: FileItem) => boolean;
  readonly render: (fileItem: FileItem) => ReactNode;
}

/** Where the settings of the rendering modules are among the other tools. */
export const ModuleOrder = 50;

/** Choosing which step is changed. Edit shows it once, over its groups. */
export const StepToolId = "step";

/** The tools there are, besides the settings of the rendering modules. */
export class ToolList extends Context.Service<
  ToolList,
  OpenList.OpenList<Tool>
>()("fade/ToolList") {}

export const toolPlugin = (tool: Tool): Plugin.Plugin =>
  Plugin.make({
    id: `fade.tool.${tool.id}`,
    needs: [ToolList],
    start: Effect.gen(function* () {
      const tools = yield* ToolList;
      yield* tools.add(tool);
    }),
  });

export const compareTools = (a: Tool, b: Tool): number => a.order - b.order;

/** Those that Fade comes with, put here by the page that shows tools. */
export const ownToolsAtom = keepAlive(make<readonly Tool[]>([]));

/** What there is to work with now. */
export interface AtHand {
  readonly hasLayer: boolean;
  readonly hasMask: boolean;
  readonly hasDrive: boolean;
  readonly isPhone: boolean;
}

export const allToolsOf = (
  workspace: Workspace,
  tools: readonly Tool[],
): readonly Tool[] =>
  tools.filter(({ workspaces }) => workspaces.includes(workspace));

/** The tools of a workspace that have something to show or change now. */
export const toolsOf = (
  workspace: Workspace,
  tools: readonly Tool[],
  fileItem: FileItem,
  { hasLayer, hasMask, hasDrive, isPhone }: AtHand,
): readonly Tool[] =>
  allToolsOf(workspace, tools).filter(
    ({ isForLayer, isForMask, isForDrive, isForPhone, isFor }) =>
      (hasLayer || !isForLayer) &&
      (hasMask || !isForMask) &&
      (hasDrive || !isForDrive) &&
      (isPhone || !isForPhone) &&
      (isFor?.(fileItem) ?? true),
  );

/** What a group of Edit has to change now. */
export const toolsInGroup = (
  group: EditGroup,
  tools: readonly Tool[],
  fileItem: FileItem,
  atHand: AtHand,
): readonly Tool[] =>
  toolsOf(group, tools, fileItem, atHand).filter(({ id }) => id !== StepToolId);

/**
 * What a phone shows: the last tool that was taken, or else the first one that
 * changes something. Only the steps are left when all others are off.
 */
export function phoneToolOf(
  workspace: Workspace,
  tools: readonly Tool[],
  taken: string | undefined,
): Tool | undefined {
  const all = allToolsOf(workspace, tools);
  return (
    all.find(({ id }) => id === taken) ??
    all[hasSteps(workspace) ? 1 : 0] ??
    all[0]
  );
}
