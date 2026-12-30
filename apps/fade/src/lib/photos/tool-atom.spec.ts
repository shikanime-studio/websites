import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { isReshapingAtom, isRetouchingAtom } from "../edits/edits-atoms";
import { isHandLentAtom, photoToolAtom } from "./tool-atom";

const tools = { heal: isRetouchingAtom, reshape: isReshapingAtom };
const uses = [null, "heal", "reshape"] as const;
type Use = (typeof uses)[number];

const step = fc.oneof(
  fc.record({
    _tag: fc.constant("use" as const),
    tool: fc.constantFrom(...uses),
  }),
  fc.record({
    _tag: fc.constant("lend" as const),
    isOn: fc.boolean(),
  }),
);

it("the key that moves the photo goes before any tool", async () => {
  await fc.assert(
    fc.property(fc.array(step), fc.boolean(), (steps, isShown) => {
      const registry = makeRegistry();
      // Also while no photo shows, and nothing looks at the tool.
      if (isShown) registry.mount(photoToolAtom);
      let [tool, isLent]: [Use, boolean] = [null, false];
      for (const now of steps) {
        switch (now._tag) {
          case "use":
            registry.set(tools.heal, now.tool === "heal");
            registry.set(tools.reshape, now.tool === "reshape");
            tool = now.tool;
            break;
          case "lend":
            registry.set(isHandLentAtom, now.isOn);
            isLent = now.isOn;
        }
        expect(registry.get(photoToolAtom)).toBe(isLent ? "hand" : tool);
      }
    }),
  );
});
