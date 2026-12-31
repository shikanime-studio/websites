import * as fc from "fast-check";
import { expect, it } from "vitest";
import { next, OnScreen } from "./on-screen";

it("was left behind only once it was seen", async () => {
  await fc.assert(
    fc.property(fc.array(fc.boolean()), (seen) => {
      const state = seen.reduce<OnScreen>(
        (state, isHere) => next(state, isHere),
        OnScreen.Unseen(),
      );
      const gone = seen.includes(true) ? OnScreen.Away() : OnScreen.Unseen();
      expect(state).toEqual(seen.at(-1) ? OnScreen.Here() : gone);
    }),
  );
});
