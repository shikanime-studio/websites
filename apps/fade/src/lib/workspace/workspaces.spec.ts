import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { hasSteps, modulesOf, workspaceOf, Workspaces } from "./workspaces";

describe("workspaces", () => {
  it("have every module once, in the order they run", () => {
    const placed = Workspaces.flatMap((one) => modulesOf(one, plugins));
    expect(new Set(placed)).toEqual(new Set(plugins));
    expect(placed).toHaveLength(plugins.length);
    for (const workspace of Workspaces) {
      const order = modulesOf(workspace, plugins).map((one) =>
        plugins.indexOf(one),
      );
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it("show the steps wherever a step has settings of its own", () => {
    for (const plugin of plugins) {
      const isWhole = plugin.kind === "frame" || plugin.kind === "lens";
      expect(hasSteps(workspaceOf(plugin))).toBe(!isWhole);
    }
  });
});
