import type { Shown } from "./folder";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isOnlyHere } from "./addresses";
import { doingIn, knownAs } from "./doing";

const entry = fc.record({
  kind: fc.constant("folder" as const),
  id: fc.oneof(
    fc.uuid(),
    fc.uuid().map((id) => `waiting:${id}`),
  ),
  parent: fc.constant(null),
  name: fc.string({ minLength: 1 }),
  changedAt: fc.nat(),
  there: fc.option(fc.uuid(), { nil: undefined }),
});
const entries = fc.uniqueArray(entry, { selector: knownAs });
const id = (among: readonly Shown[]) =>
  fc.option(
    fc.oneof(fc.uuid(), ...among.map((one) => fc.constant(knownAs(one)))),
  );
const asked = entries.chain((among) =>
  fc.record({
    among: fc.constant(among),
    rename: id(among),
    move: id(among),
  }),
);

describe("what an address asks to do", async () => {
  it("is done with an entry of the folder that Boites has, or not at all", async () => {
    await fc.assert(
      fc.property(asked, ({ among, rename, move }) => {
        const wanted = rename ?? move;
        const found = among.find((one) => knownAs(one) === wanted);
        const doing = doingIn({ rename, move }, among);
        if (found && !isOnlyHere(found)) {
          expect(doing).toEqual({
            what: rename === null ? "move" : "rename",
            entry: found,
          });
        } else {
          expect(doing).toBeNull();
        }
      }),
    );
  });
});
