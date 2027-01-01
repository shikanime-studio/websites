import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { JoinedTools } from "./joined-tools";
import { placedModules } from "./module-tools";
import { isWorkspace, workspaceOf } from "./workspaces";

const isOn = fc.subarray([...plugins]);

describe("placedModules", () => {
  it("has each module that is on in one tool, but the crop", async () => {
    await fc.assert(
      fc.property(isOn, (modules) => {
        const placed = placedModules(modules).flatMap(({ tool }) =>
          tool._tag === "joined" ? tool.parts : [tool.module],
        );
        const expected = modules.filter(({ kind }) => kind !== "frame");
        expect(placed).toHaveLength(expected.length);
        expect(new Set(placed)).toEqual(new Set(expected));
      }),
    );
  });

  it("keeps the parts of a tool in its order, in the group of each", async () => {
    await fc.assert(
      fc.property(isOn, (modules) => {
        for (const { id, workspaces, tool } of placedModules(modules)) {
          expect(workspaces.every(isWorkspace)).toBe(true);
          if (tool._tag === "one") continue;
          const order = JoinedTools.find((one) => one.id === id)?.parts ?? [];
          const at = tool.parts.map((part) => order.indexOf(part.id));
          expect(at).toEqual([...at].sort((a, b) => a - b));
          expect(new Set(tool.parts.map(workspaceOf))).toEqual(
            new Set(workspaces),
          );
        }
      }),
    );
  });
});
