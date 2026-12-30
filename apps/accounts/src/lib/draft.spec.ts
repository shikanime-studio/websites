import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { forgetDrafts, handleDraftAtom, nameDraftAtom } from "./draft";

const drafts = { name: nameDraftAtom, handle: handleDraftAtom };

function read(draft: typeof nameDraftAtom) {
  const registry = make();
  const value = registry.get(draft);
  registry.dispose();
  return value;
}

describe.each(Object.entries(drafts))("a %s being typed", (_, draft) => {
  it("is found again after a refresh, and gone after signing out", async () => {
    await fc.assert(
      fc.property(fc.string(), (typed) => {
        const registry = make();
        registry.mount(draft);
        registry.set(draft, typed);
        registry.dispose();
        expect(read(draft)).toBe(typed);
        forgetDrafts(sessionStorage);
        expect(read(draft)).toBeNull();
      }),
      { numRuns: 50 },
    );
  });
});
