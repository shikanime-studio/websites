import { describe, expect, it } from "vitest";
import {
  LayerIcons,
  ownToolIds,
  PlaceIcons,
  ScopeIcons,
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

  it("tells tools, workspaces and steps apart", () => {
    const all = [
      ...tools.map(toolIcon),
      ...Object.values(WorkspaceIcons),
      ...Object.values(ScopeIcons),
      PlaceIcons.edit,
      ...Object.values(LayerIcons),
    ];
    expect(new Set(all).size).toBe(all.length);
  });

  it("has one for what it does not know", () => {
    expect(toolIcon("toString")).toBe(SomeModuleIcon);
  });
});
