import { describe, expect, it } from "vitest";
import {
  LayerIcons,
  ownToolIds,
  SomeModuleIcon,
  toolIcon,
  WorkspaceIcons,
} from "./icons";
import { plugins } from "./plugins/plugins";
import { toolOfModule } from "./workspace/joined-tools";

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

  // A tool of several modules can have the icon of one of them, and a group that
  // of what it is opened for: only what stands side by side has to differ.
  const shown = tools.filter((id) => toolOfModule(id) === id);

  it.each([
    ["tools", shown.map(toolIcon)],
    ["groups", Object.values(WorkspaceIcons)],
    ["steps", Object.values(ofSteps)],
  ])("tells %s apart", (_, icons) => {
    expect(new Set(icons).size).toBe(icons.length);
  });

  it("has one for what it does not know", () => {
    expect(toolIcon("toString")).toBe(SomeModuleIcon);
  });
});
