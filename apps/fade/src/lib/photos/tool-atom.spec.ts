import type { TakenTool } from "./tool-atom";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isReshapingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { isHandLentAtom, photoToolAtom, takenToolAtom } from "./tool-atom";

const tools = { heal: isRetouchingAtom, reshape: isReshapingAtom };
const uses = [null, "heal", "reshape"] as const;
type Use = (typeof uses)[number];

const taken = fc.constantFrom("hand" as const, "pull" as const, null);

const step = fc.oneof(
  fc.record({
    _tag: fc.constant("use" as const),
    tool: fc.constantFrom(...uses),
  }),
  fc.record({ _tag: fc.constant("take" as const), tool: taken }),
  fc.record({ _tag: fc.constant("lend" as const), isOn: fc.boolean() }),
);

it("what was taken is put away on the way out of Edit, and can't be taken there", async () => {
  const elsewhere = fc.constantFrom("library", "export");
  await fc.assert(
    fc.property(elsewhere, taken, (place, tool) => {
      const registry = makeRegistry();
      registry.set(workspaceAtom, "edit");
      registry.set(takenToolAtom, tool);
      expect(registry.get(photoToolAtom)).toBe(tool);
      registry.set(workspaceAtom, place);
      registry.set(takenToolAtom, tool);
      expect(registry.get(photoToolAtom)).toBeNull();
      registry.set(workspaceAtom, "edit");
      expect(registry.get(photoToolAtom)).toBeNull();
    }),
  );
});

it("what was taken lies over any tool, until another is in use", async () => {
  await fc.assert(
    fc.property(fc.array(step), fc.boolean(), (steps, isShown) => {
      const registry = makeRegistry();
      // Also while no photo shows, and nothing looks at the tool.
      if (isShown) registry.mount(photoToolAtom);
      let [tool, held, isLent]: [Use, TakenTool | null, boolean] = [
        ...([null, null, false] as const),
      ];
      for (const now of steps) {
        switch (now._tag) {
          case "use":
            registry.set(tools.heal, now.tool === "heal");
            registry.set(tools.reshape, now.tool === "reshape");
            if (now.tool !== tool) held = null;
            tool = now.tool;
            break;
          case "take":
            registry.set(takenToolAtom, now.tool);
            held = now.tool;
            break;
          case "lend":
            registry.set(isHandLentAtom, now.isOn);
            isLent = now.isOn;
        }
        expect(registry.get(photoToolAtom)).toBe(
          isLent ? "hand" : (held ?? tool),
        );
      }
    }),
  );
});
