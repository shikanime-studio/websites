import type { Title } from "../../i18n/titles";
import type { Panel } from "./panel-atoms";
import type { GroupAction, ToolGroup } from "./tool-groups";
import type { Tool } from "./tools";
import { Equal } from "effect";
import { make, withEquality, writable } from "effect/reactivity/Atom";
import { groupIcon } from "../icons";
import { panelsAtom, pluginsAtom, toolsAtom } from "../plugins/plugin-atoms";
import { settingActionAtom, settingsAtom } from "../settings";
import { onlyToolIn, titleOfGroup } from "./group-titles";
import { canChange, changeGroups, groupsOf } from "./tool-groups";
import { compareTools, homedIn, ModuleOrder } from "./tools";
import { isEditGroup, workspaceOf } from "./workspaces";

/** What a group has to know of a tool, which is less than what draws it. */
type Known = Pick<Tool, "id" | "label" | "workspaces" | "order" | "isForPhone">;

const knownAtom = make((get): readonly Known[] =>
  [
    ...get(toolsAtom),
    ...get(pluginsAtom)
      .filter(({ kind }) => kind !== "frame")
      .map((module) => ({
        ...{ id: module.id, label: module, order: ModuleOrder },
        workspaces: [workspaceOf(module)],
      })),
  ].sort(compareTools),
);

/** The tools that can be in a group, and where each starts. */
export const homedToolsAtom = make((get) => homedIn(get(knownAtom))).pipe(
  withEquality(Equal.equals),
);

/** The groups of tools in Edit, and every change of them. */
export const toolGroupsAtom = writable(
  (get): readonly ToolGroup[] =>
    groupsOf(get(settingsAtom).toolGroups ?? [], get(homedToolsAtom)),
  (ctx, action: GroupAction) => {
    ctx.set(settingActionAtom, {
      ...{ _tag: "set", id: "toolGroups" },
      value: changeGroups(ctx.get(toolGroupsAtom), action).filter(({ id }) =>
        canChange(id),
      ),
    });
  },
).pipe(withEquality(Equal.equals));

/** What a tool in a group is called. One that is off has only its id. */
export const toolTitlesAtom = make(
  (get): ReadonlyMap<string, Title> =>
    new Map(get(knownAtom).map(({ id, label }) => [id, label])),
);

/**
 * The panels there are, with one for each group that people made. That is the
 * panel of the effects under another name, so that nothing here draws any.
 */
export const allPanelsAtom = make((get): readonly Panel[] => {
  const panels = get(panelsAtom);
  const like = panels.find(({ id }) => id === "effects");
  if (!like) return panels;
  const titles = get(toolTitlesAtom);
  return [
    ...panels,
    ...get(toolGroupsAtom)
      .filter(({ id }) => !isEditGroup(id))
      .map((group): Panel => ({
        ...{ ...like, id: group.id },
        title: titleOfGroup(group, titles),
        icon: groupIcon(group),
        only: onlyToolIn(group),
      })),
  ];
}).pipe(withEquality(Equal.equals));

/** What a window asks about: a group, or the first tools of a new one. */
export type AskedGroup =
  | ToolGroup
  | { readonly isNew: true; readonly tools: readonly string[] };

/** The group that is asked about in a window, if that is open. */
export const askedGroupAtom = make<AskedGroup | null>(null);
