import type { Held } from "./hold";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { Hold, HoldEvent, initial, next, readingOf } from "./hold";

const held: Held = {
  ...{ module: "any", undo: {} },
  grip: {
    pull: ({ across, up }) => ({
      changes: {},
      reading: { kind: "level", level: across + up },
    }),
  },
};
const share = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);
const at = fc.record({ x: share, y: share });
const went = fc.record({ across: share, up: share });
const event = fc.oneof(
  at.map((place) => HoldEvent.Press({ at: place })),
  went.map((to) => HoldEvent.Move({ went: to })),
  fc.constantFrom(held, null).map((one) => HoldEvent.Grasp({ held: one })),
  fc.constantFrom(HoldEvent.Release(), HoldEvent.Cancel()),
);
const some = fc.array(event).map((events) => events.reduce(next, initial));

it("shows how far the pointer went, also while the color was read", async () => {
  await fc.assert(
    fc.property(some, at, went, fc.boolean(), (hold, place, to, isLate) => {
      const grasp = HoldEvent.Grasp({ held });
      const move = HoldEvent.Move({ went: to });
      const events = isLate ? [move, grasp] : [grasp, move];
      const now = events.reduce(
        next,
        next(hold, HoldEvent.Press({ at: place })),
      );
      expect(now).toMatchObject({ _tag: "Holding", at: place });
      expect(readingOf(now)).toEqual({
        kind: "level",
        level: to.across + to.up,
      });
    }),
  );
});

it("holds nothing once it is let go and its color is read, or cancelled", async () => {
  await fc.assert(
    fc.property(some, fc.constantFrom(held, null), (hold, found) => {
      const grasp = HoldEvent.Grasp({ held: found });
      const released = next(next(hold, HoldEvent.Release()), grasp);
      expect(released).toEqual(Hold.Free());
      const cancelled = next(next(hold, HoldEvent.Cancel()), grasp);
      expect(cancelled).toEqual(Hold.Free());
    }),
  );
});
