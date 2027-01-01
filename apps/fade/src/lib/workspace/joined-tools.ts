import type { MessageKey } from "../../i18n/messages";
import type { EditGroup } from "./workspaces";

/** Modules that change the same thing, which are one tool for who edits. */
export interface JoinedTool {
  readonly id: string;
  readonly label: MessageKey;
  readonly group: EditGroup;
  /** The ids of its modules, in the order that their settings are in. */
  readonly parts: readonly string[];
  /** Those of them that few photos need, folded under their names. */
  readonly folded?: readonly string[];
  /** Whether it is open for who never opened or folded it. */
  readonly isOpenAtFirst?: boolean;
}

export const JoinedTools: readonly JoinedTool[] = [
  {
    ...{ id: "colors", label: "tool.colors", group: "color" },
    ...{ parts: ["color", "colorTone"], folded: ["colorTone"] },
    isOpenAtFirst: true,
  },
  {
    ...{ id: "mix", label: "tool.mix", group: "color" },
    ...{ parts: ["mixer", "saturation"], folded: ["saturation"] },
  },
  {
    ...{ id: "grade", label: "tool.grade", group: "color" },
    ...{ parts: ["wheels", "channels"], folded: ["channels"] },
  },
  {
    ...{ id: "complexion", label: "tool.complexion", group: "people" },
    parts: ["skin", "whiten"],
  },
  {
    ...{ id: "hair", label: "tool.hair", group: "people" },
    parts: ["recolor", "fabric", "wig"],
  },
  {
    ...{ id: "figure", label: "tool.figure", group: "people" },
    parts: ["face", "body"],
  },
  {
    ...{ id: "detail", label: "tool.detail", group: "effects" },
    parts: ["presence", "sharpen", "noise"],
  },
  {
    ...{ id: "film", label: "tool.film", group: "effects" },
    parts: ["vignette", "grain"],
  },
];

/** The tool that has a module, which is the module itself for most. */
export const joinedWith = (module: string): JoinedTool | undefined =>
  JoinedTools.find(({ parts }) => parts.includes(module));

/** The id of the tool that has the settings of a module. */
export const toolOfModule = (module: string): string =>
  joinedWith(module)?.id ?? module;

/** The modules that are somewhere else than their own plugin says. */
export const Homes: Readonly<Record<string, EditGroup>> = {
  ...{ makeup: "people", aifill: "retouch" },
};

/** In which order the tools of a group are, after those with one of their own. */
const Order = [
  ...["light", "colors", "curve", "mix", "grade"],
  ...["complexion", "makeup", "hair", "figure"],
  ...["detail", "film", "backdrop", "relight", "pixelSort"],
];

/** Where a tool is among the others. What people add comes after those of Fade. */
export const orderOf = (id: string): number => {
  const at = Order.indexOf(id);
  return at < 0 ? 1 : at / Order.length;
};

/** What a tool is explained with: itself, or the modules that it always shows. */
export function explainedBy(tool: string): readonly string[] {
  const joined = JoinedTools.find(({ id }) => id === tool);
  if (!joined) return [tool];
  const { parts, folded = [] } = joined;
  return parts.filter((id) => !folded.includes(id));
}
