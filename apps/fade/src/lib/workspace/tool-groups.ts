import type { EditGroup } from "./workspaces";
import { Schema } from "effect";
import { EditGroups, isEditGroup, isForPhoto } from "./workspaces";

/**
 * Which tools are under each other, as data. Color and Effects are groups that
 * Fade comes with, and people make others out of their tools. A tool that
 * stands on its own is a group of one.
 */
export const ToolGroupSchema = Schema.Struct({
  id: Schema.String,
  /** Without it, a group is called after its first tool. */
  name: Schema.optional(Schema.String),
  tools: Schema.Array(Schema.String),
});
export type ToolGroup = typeof ToolGroupSchema.Type;

/** A tool that can be moved, and the group that it starts in. */
export interface Homed {
  readonly id: string;
  readonly home: EditGroup;
}

/** The group with the tools that hold the photo, which stay together. */
const FixedGroup: EditGroup = "frame";

export const isOwnGroup = isEditGroup;
export const canChange = (group: string): boolean => group !== FixedGroup;

const insertAt = (
  tools: readonly string[],
  at: number,
  id: string,
): readonly string[] => [...tools.slice(0, at), id, ...tools.slice(at)];

/** With a tool where it is in the order that it starts in. */
function withHomed(
  tools: readonly string[],
  id: string,
  order: ReadonlyMap<string, number>,
): readonly string[] {
  const at = (one: string) => order.get(one) ?? -1;
  const next = tools.findIndex((one) => at(one) > at(id));
  return next < 0 ? [...tools, id] : insertAt(tools, next, id);
}

/**
 * Every tool in one group, whatever was stored. One that is new is where it
 * starts, and one that is not there now keeps its spot, to be back in it later.
 */
export function groupsOf(
  stored: readonly ToolGroup[],
  tools: readonly Homed[],
): readonly ToolGroup[] {
  const homes = new Map(tools.map(({ id, home }) => [id, home]));
  const order = new Map(tools.map(({ id }, index) => [id, index]));
  const seen = new Set<string>();
  const isNew = (id: string) => !seen.has(id) && Boolean(seen.add(id));
  const known = new Set<string>();
  const kept = stored
    .filter(({ id }) => canChange(id))
    .filter(({ id }) => !known.has(id) && Boolean(known.add(id)))
    .map((group) => ({
      ...group,
      tools: group.tools.filter(
        (id) => canChange(homes.get(id) ?? "") && isNew(id),
      ),
    }));
  const own = EditGroups.map((id): ToolGroup => {
    const group = kept.find((one) => one.id === id) ?? { id, tools: [] };
    return tools
      .filter((tool) => tool.home === id && !seen.has(tool.id))
      .reduce<ToolGroup>(
        (all, tool) => ({
          ...all,
          tools: withHomed(all.tools, tool.id, order),
        }),
        group,
      );
  });
  const others = kept.filter(
    ({ id, tools: held }) => !isOwnGroup(id) && held.length > 0,
  );
  return [...own, ...others];
}

export type GroupAction =
  /** Into another group, before one of its tools or as the last. */
  | {
      readonly _tag: "move";
      readonly tool: string;
      readonly to: string;
      readonly before?: string | undefined;
    }
  /** Make a group of these tools, or change one to have just these. */
  | {
      readonly _tag: "set";
      readonly id: string;
      readonly name?: string | undefined;
      readonly tools: readonly string[];
    }
  /** Its tools go back to where they started. */
  | { readonly _tag: "delete"; readonly id: string };

const without = (
  groups: readonly ToolGroup[],
  taken: readonly string[],
): readonly ToolGroup[] =>
  groups.map((group) => ({
    ...group,
    tools: group.tools.filter((id) => !taken.includes(id)),
  }));

/** Groups as they are to be stored, for `groupsOf` to make whole again. */
export function changeGroups(
  groups: readonly ToolGroup[],
  action: GroupAction,
): readonly ToolGroup[] {
  switch (action._tag) {
    case "move": {
      const { tool, to, before } = action;
      if (tool === before) return groups;
      return without(groups, [tool]).map((group) => {
        if (group.id !== to) return group;
        const at = before === undefined ? -1 : group.tools.indexOf(before);
        return {
          ...group,
          tools:
            at < 0 ? [...group.tools, tool] : insertAt(group.tools, at, tool),
        };
      });
    }
    case "set": {
      const { id, tools } = action;
      const name = action.name?.trim();
      const group: ToolGroup = { id, tools, ...(name && { name }) };
      const others = without(groups, tools);
      return others.some((one) => one.id === id)
        ? others.map((one) => (one.id === id ? group : one))
        : [...others, group];
    }
    case "delete":
      return groups.filter(({ id }) => id !== action.id);
  }
}

/** The group that has a tool. */
export const groupWith = (
  groups: readonly ToolGroup[],
  tool: string,
): ToolGroup | undefined => groups.find(({ tools }) => tools.includes(tool));

/**
 * The group that the tools show. In place of one with a panel of its own, it is
 * one that leaves the settings of the step in sight.
 */
export const shownOf = (
  inside: readonly ToolGroup[],
  wanted: string,
): ToolGroup | undefined =>
  inside.find(({ id }) => id === wanted) ??
  inside.find(({ id }) => !isForPhoto(id)) ??
  inside[0];
