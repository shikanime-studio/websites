import { make } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { chosenAtom, selectedNameAtom } from "../ui-atoms";
import { isFollowing } from "./arrival";

const name = fc.stringMatching(/^DSCF\d{4}\.JPG$/);

describe("whether the next photo takes the screen", () => {
  it("does for the first, and for who looks at the last", async () => {
    await fc.assert(
      fc.property(name, name, (last, shown) => {
        const registry = make();
        registry.set(selectedNameAtom, shown);
        expect(isFollowing(null, registry)).toBe(true);
        expect(isFollowing(last, registry)).toBe(last === shown);
      }),
    );
  });

  it("never does while several are chosen", async () => {
    await fc.assert(
      fc.property(
        fc.option(name),
        fc.uniqueArray(name, { minLength: 1 }),
        (last, chosen) => {
          const all = new Map(chosen.map((one) => [one, 1]));
          const registry = make({ initialValues: [[chosenAtom, all]] });
          registry.set(selectedNameAtom, last);
          expect(isFollowing(last, registry)).toBe(false);
        },
      ),
    );
  });
});
