import type { Middle } from "./middle-address";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { frameToolOf, holdForAtom } from "./group-frame-tool";
import { Middles } from "./middle-address";
import { middleAtom } from "./middle-atoms";
import { frameToolAtom, isFrameTool } from "./workspace-atoms";
import { EditGroups } from "./workspaces";

const group = fc.constantFrom(...EditGroups);
const middle = fc.constantFrom<Middle>(...Middles);

it("has in hand what the last opened group is for, on one photo", async () => {
  await fc.assert(
    fc.property(fc.array(group, { minLength: 1 }), (opened) => {
      const registry = makeRegistry();
      registry.set(middleAtom, "one");
      for (const one of opened) registry.set(holdForAtom, one);
      const last = opened.at(-1)!;
      expect(registry.get(frameToolAtom)).toBe(frameToolOf(last));
      registry.dispose();
    }),
  );
});

it("takes nothing in hand over all photos, and can always put it down", async () => {
  await fc.assert(
    fc.property(group, middle, (opened, shown) => {
      const registry = makeRegistry();
      registry.set(middleAtom, shown);
      registry.set(holdForAtom, opened);
      const held = registry.get(frameToolAtom);
      expect(isFrameTool(held)).toBe(
        shown === "one" && frameToolOf(opened) !== null,
      );
      registry.set(holdForAtom, "color");
      expect(registry.get(frameToolAtom)).toBeNull();
      registry.dispose();
    }),
  );
});
