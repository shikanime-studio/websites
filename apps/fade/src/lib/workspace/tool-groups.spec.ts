import type { GroupAction, Homed, ToolGroup } from "./tool-groups";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  canChange,
  changeGroups,
  groupsOf,
  groupWith,
  shownOf,
} from "./tool-groups";
import { EditGroups, isForPhoto } from "./workspaces";

const toolId = fc.constantFrom(..."abcdefgh");
const groupId = fc.constantFrom(...EditGroups, "mine", "yours");
const homed: fc.Arbitrary<readonly Homed[]> = fc.uniqueArray(
  fc.record({ id: toolId, home: fc.constantFrom(...EditGroups) }),
  { selector: ({ id }) => id },
);
const stored: fc.Arbitrary<readonly ToolGroup[]> = fc.array(
  fc.record(
    { id: groupId, name: fc.string(), tools: fc.array(toolId) },
    { requiredKeys: ["id", "tools"] },
  ),
);
const free = fc.uniqueArray(toolId, { minLength: 1 });
const action: fc.Arbitrary<GroupAction> = fc.oneof(
  fc.record({
    _tag: fc.constant("move" as const),
    tool: toolId,
    to: groupId.filter(canChange),
    before: fc.option(toolId, { nil: undefined }),
  }),
  fc.record({
    _tag: fc.constant("set" as const),
    id: fc.constantFrom("mine", "yours", "new"),
    name: fc.option(fc.string(), { nil: undefined }),
    tools: free,
  }),
  fc.record({
    _tag: fc.constant("delete" as const),
    id: fc.constantFrom("mine", "yours"),
  }),
);

/** Those that are there, in their groups. */
const placed = (groups: readonly ToolGroup[], tools: readonly Homed[]) =>
  groups
    .flatMap((group) => group.tools)
    .filter((id) => tools.some((tool) => tool.id === id));

describe("groupsOf", () => {
  it("has every tool once, whatever was stored and done since", async () => {
    await fc.assert(
      fc.property(stored, homed, fc.array(action), (before, tools, actions) => {
        const groups = actions.reduce(
          (all, one) => groupsOf(changeGroups(all, one), tools),
          groupsOf(before, tools),
        );
        expect(placed(groups, tools).sort()).toEqual(
          tools.map(({ id }) => id).sort(),
        );
        const ids = groups.map(({ id }) => id);
        expect(new Set(ids).size).toBe(ids.length);
        // The three of Fade are always there, and first.
        expect(ids.slice(0, EditGroups.length)).toEqual([...EditGroups]);
        // What holds the photo stays together.
        const frame = tools.filter(({ home }) => home === "frame");
        expect(groups[0]!.tools).toEqual(frame.map(({ id }) => id));
        for (const group of groups.slice(EditGroups.length))
          expect(group.tools).not.toEqual([]);
      }),
    );
  });

  it("changes nothing that is whole", async () => {
    await fc.assert(
      fc.property(stored, homed, (before, tools) => {
        const groups = groupsOf(before, tools);
        expect(groupsOf(groups, tools)).toEqual(groups);
      }),
    );
  });

  it("starts with the tools in their order", async () => {
    await fc.assert(
      fc.property(homed, (tools) => {
        for (const { id, tools: held } of groupsOf([], tools))
          expect(held).toEqual(
            tools.filter(({ home }) => home === id).map((tool) => tool.id),
          );
      }),
    );
  });

  it("keeps the spot of a tool that is off", async () => {
    await fc.assert(
      fc.property(stored, homed, toolId, (before, tools, off) => {
        const groups = groupsOf(before, tools);
        const moved = groups.filter(({ id }) => canChange(id));
        const left = tools.filter(({ id }) => id !== off);
        expect(groupsOf(groupsOf(moved, left), tools)).toEqual(groups);
      }),
    );
  });
});

describe("changeGroups", () => {
  const whole = fc
    .tuple(stored, homed)
    .map(([before, tools]) => ({ groups: groupsOf(before, tools), tools }));
  const movable = whole.chain(({ groups, tools }) => {
    const can = tools.filter(({ home }) => canChange(home));
    return can.length === 0
      ? fc.constant(null)
      : fc.record({
          ...{ groups: fc.constant(groups), tools: fc.constant(tools) },
          tool: fc.constantFrom(...can.map(({ id }) => id)),
        });
  });

  it("puts a tool before another one, or last", async () => {
    await fc.assert(
      fc.property(movable, fc.nat(), fc.nat(), (case_, pick, spot) => {
        fc.pre(case_ !== null);
        const { groups, tools, tool } = case_;
        const targets = groups.filter(({ id }) => canChange(id));
        const to = targets[pick % targets.length]!;
        const others = to.tools.filter((id) => id !== tool);
        const before = others[spot % (others.length + 1)];
        const after = groupsOf(
          changeGroups(groups, { _tag: "move", tool, to: to.id, before }),
          tools,
        );
        const held = after.find(({ id }) => id === to.id)!.tools;
        expect(held[held.indexOf(tool) + 1]).toBe(before);
        expect(held.filter((id) => id !== tool)).toEqual(others);
      }),
    );
  });

  it("makes a group of a tool, and undoes it with a delete", async () => {
    await fc.assert(
      fc.property(homed, fc.string(), (tools, name) => {
        const can = tools.filter(({ home }) => canChange(home));
        fc.pre(can.length > 0);
        const [{ id: tool }] = can as [Homed];
        const start = groupsOf([], tools);
        const made = groupsOf(
          changeGroups(start, { _tag: "set", id: "mine", name, tools: [tool] }),
          tools,
        );
        const group = groupWith(made, tool)!;
        expect(group).toEqual({
          ...{ id: "mine", tools: [tool] },
          ...(name.trim() && { name: name.trim() }),
        });
        const back = changeGroups(made, { _tag: "delete", id: "mine" });
        expect(groupsOf(back, tools)).toEqual(start);
      }),
    );
  });
});

describe("shownOf", () => {
  it("shows the wanted group, or else one that shows the step", async () => {
    await fc.assert(
      fc.property(stored, groupId, (inside, wanted) => {
        const shown = shownOf(inside, wanted);
        const ids = inside.map(({ id }) => id);
        if (ids.includes(wanted)) expect(shown?.id).toBe(wanted);
        else if (!ids.every(isForPhoto))
          expect(isForPhoto(shown!.id)).toBe(false);
        else expect(shown).toBe(inside[0]);
      }),
    );
  });
});
