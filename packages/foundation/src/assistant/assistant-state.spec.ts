import type { AssistantWay } from "./assistant-state";
import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import {
  assistantHereAtom,
  assistantStateAtom,
  isAssistantHereAtom,
  NoAssistant,
} from "./assistant-state";

const way = fc.constantFrom<AssistantWay>("room", 47_821, 47_822);

it("says that an assistant is online only while it is, and asked", async () => {
  await fc.assert(
    fc.property(fc.uniqueArray(way), fc.option(way), (ways, asked) => {
      const registry = make();
      registry.set(assistantStateAtom, {
        ...{ ...NoAssistant, connected: new Set(ways) },
        last:
          asked === null
            ? null
            : { way: asked, tool: "t", input: {}, by: "Claude" },
      });
      const here = registry.get(assistantHereAtom);
      const isOnline = ways.includes("room") && asked === "room";
      const isOnComputer = ways.some((one) => one !== "room");
      expect(here === "online").toBe(isOnline);
      expect(here === "computer").toBe(!isOnline && isOnComputer);
      expect(registry.get(isAssistantHereAtom)).toBe(isOnline || isOnComputer);
    }),
  );
});
