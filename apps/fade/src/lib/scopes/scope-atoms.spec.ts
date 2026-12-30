import type { Space } from "../workspace/grid";
import type { Look } from "../workspace/grid-boxes";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { settingsAtom } from "../settings";
import { frontOf } from "../workspace/grid";
import { placedAtom } from "../workspace/panel-atoms";
import { chosenScopesAtom, shownScopesAtom } from "./scope-atoms";
import { ScopeIds } from "./scopes";

afterEach(() => localStorage.clear());

const box = { left: 0, top: 0, width: 1, height: 1 };
const id = fc.constantFrom<string[]>(...ScopeIds, "tools", "photos");
const spaces = fc.array(
  fc.record({
    space: fc.record({
      _tag: fc.constant("space"),
      panels: fc.uniqueArray(id, { minLength: 1 }),
      front: id,
    }) satisfies fc.Arbitrary<Space>,
    box: fc.constant(box),
    look: fc.constantFrom<Look[]>("open", "bar", "strip"),
  }),
);
const chosen = fc.subarray([...ScopeIds]);

describe("shownScopesAtom", () => {
  it("has the scopes in front of what is open, and no others", async () => {
    await fc.assert(
      fc.property(spaces, chosen, (placed, scopes) => {
        const registry = makeRegistry();
        registry.set(settingsAtom, { scopes });
        registry.set(placedAtom, { photo: box, spaces: placed, edges: [] });
        const open = placed
          .filter(({ look }) => look === "open")
          .map(({ space }) => frontOf(space));
        expect(registry.get(shownScopesAtom)).toEqual(
          ScopeIds.filter((scope) => open.includes(scope)),
        );
      }),
    );
  });

  it("has those that are switched on where there are no panels", async () => {
    await fc.assert(
      fc.property(chosen, fc.constantFrom(...ScopeIds), (scopes, other) => {
        const registry = makeRegistry();
        registry.set(settingsAtom, { scopes });
        expect(registry.get(shownScopesAtom)).toEqual(scopes);
        registry.set(chosenScopesAtom, other);
        expect(registry.get(shownScopesAtom).includes(other)).toBe(
          !scopes.includes(other),
        );
      }),
    );
  });
});
