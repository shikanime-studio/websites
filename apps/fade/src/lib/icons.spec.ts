import { describe, expect, it } from "vitest";
import {
  LayerIcons,
  ownToolIds,
  PlaceIcons,
  SomeModuleIcon,
  toolIcon,
  WorkspaceIcons,
} from "./icons";
import { plugins } from "./plugins/plugins";

describe("icons", () => {
  const tools = [...ownToolIds, ...plugins.map(({ id }) => id)];

  it.each(tools)("has one of its own for the tool %s", (id) => {
    expect(toolIcon(id)).not.toBe(SomeModuleIcon);
  });

  // What "Add step" calls the whole photo is a step without a mask.
  const { whole, ...ofSteps } = LayerIcons;

  it("has one for the whole photo, added or there", () => {
    expect(whole).toBe(ofSteps.all);
  });

  it("tells tools, workspaces and steps apart", () => {
    const all = [
      ...tools.map(toolIcon),
      ...Object.values(WorkspaceIcons),
      PlaceIcons.edit,
      ...Object.values(ofSteps),
    ];
    expect(new Set(all).size).toBe(all.length);
  });

  it("has one for what it does not know", () => {
    expect(toolIcon("toString")).toBe(SomeModuleIcon);
  });
});
