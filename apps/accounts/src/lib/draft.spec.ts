import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { forgetDrafts, nameDraftAtom } from "./draft";

function read() {
  const registry = make();
  const value = registry.get(nameDraftAtom);
  registry.dispose();
  return value;
}

describe("a name being typed", async () => {
  it("is found again after a refresh, and gone after signing out", async () => {
    await fc.assert(
      fc.property(fc.string(), (name) => {
        const registry = make();
        registry.mount(nameDraftAtom);
        registry.set(nameDraftAtom, name);
        registry.dispose();
        expect(read()).toBe(name);
        forgetDrafts(sessionStorage);
        expect(read()).toBeNull();
      }),
      { numRuns: 50 },
    );
  });
});
