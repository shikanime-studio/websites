import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isReshapingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { workspaceAtom } from "../workspace/workspace-atoms";
import { isHandLentAtom, isHandTakenAtom, photoToolAtom } from "./tool-atom";

const tools = { heal: isRetouchingAtom, reshape: isReshapingAtom };
const uses = [null, "heal", "reshape"] as const;
type Use = (typeof uses)[number];

const step = fc.oneof(
  fc.record({
    _tag: fc.constant("use" as const),
    tool: fc.constantFrom(...uses),
  }),
  fc.record({
    _tag: fc.constantFrom("take" as const, "lend" as const),
    isOn: fc.boolean(),
  }),
);

it("the hand is put away on the way out of Edit, and can't be taken there", async () => {
  const elsewhere = fc.constantFrom("library", "export");
  await fc.assert(
    fc.property(elsewhere, fc.boolean(), (place, isTaken) => {
      const registry = makeRegistry();
      registry.set(workspaceAtom, "edit");
      registry.set(isHandTakenAtom, true);
      expect(registry.get(photoToolAtom)).toBe("hand");
      registry.set(workspaceAtom, place);
      registry.set(isHandTakenAtom, isTaken);
      expect(registry.get(photoToolAtom)).toBeNull();
      registry.set(workspaceAtom, "edit");
      expect(registry.get(photoToolAtom)).toBeNull();
    }),
  );
});

it("the hand lies over any tool, until another is taken", async () => {
  await fc.assert(
    fc.property(fc.array(step), fc.boolean(), (steps, isShown) => {
      const registry = makeRegistry();
      // Also while no photo shows, and nothing looks at the tool.
      if (isShown) registry.mount(photoToolAtom);
      let [tool, isTaken, isLent]: [Use, boolean, boolean] = [
        ...([null, false, false] as const),
      ];
      for (const now of steps) {
        switch (now._tag) {
          case "use":
            registry.set(tools.heal, now.tool === "heal");
            registry.set(tools.reshape, now.tool === "reshape");
            if (now.tool !== tool) isTaken = false;
            tool = now.tool;
            break;
          case "take":
            registry.set(isHandTakenAtom, now.isOn);
            isTaken = now.isOn;
            break;
          case "lend":
            registry.set(isHandLentAtom, now.isOn);
            isLent = now.isOn;
        }
        expect(registry.get(photoToolAtom)).toBe(
          isTaken || isLent ? "hand" : tool,
        );
      }
    }),
  );
});
