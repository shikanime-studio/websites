import type { Waits } from "../usual";
import type { Lack } from "./together";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { next, showsAt, Together } from "./together";

const time = fc.integer({ min: 0, max: 2000 });
const waits: fc.Arbitrary<Waits> = fc.record({
  quiet: time,
  stays: time,
  patience: time,
});
const lack = fc.constantFrom<Lack>("answer", "filling", "nothing");
/** Looks one after the other, as time passes. */
const looks = fc
  .array(fc.record({ lack, later: time }), { minLength: 1 })
  .map((steps) => {
    let now = 0;
    return steps.map(({ lack, later }) => ({ lack, now: (now += later) }));
  });

const start = Together.Reading({ since: 0 });
const isShown = Together.$is("Shown");

/** The state before and after each look. */
const followed = (
  all: readonly { lack: Lack; now: number }[],
  waits: Waits,
) => {
  let state: Together = start;
  return all.map((look) => {
    const before = state;
    state = next(before, look, waits);
    return { before, look, after: state };
  });
};

describe("a part of a page that shows at once", () => {
  it("never shows without its answer", async () => {
    await fc.assert(
      fc.property(looks, waits, (looks, waits) =>
        followed(looks, waits).every(
          ({ look, after }) => look.lack !== "answer" || !isShown(after),
        ),
      ),
    );
  });

  it("stays once it shows, whatever comes into it", async () => {
    await fc.assert(
      fc.property(looks, waits, (looks, waits) =>
        followed(looks, waits).every(
          ({ before, look, after }) =>
            !isShown(before) || look.lack === "answer" || isShown(after),
        ),
      ),
    );
  });

  it("shows at the time that it says, and not before", async () => {
    await fc.assert(
      fc.property(looks, waits, (looks, waits) => {
        for (const { look, after } of followed(looks, waits)) {
          if (after._tag !== "Filling") continue;
          const at = showsAt(after, look, waits);
          expect(at).toBeGreaterThan(look.now);
          expect(isShown(next(after, { ...look, now: at }, waits))).toBe(true);
        }
      }),
    );
  });

  it("keeps an outline that showed for long enough to be seen", async () => {
    await fc.assert(
      fc.property(looks, waits, (looks, waits) =>
        followed(looks, waits).every(({ before, look, after }) => {
          if (isShown(before) || !isShown(after)) return true;
          const shownFor = look.now - before.since - waits.quiet;
          return shownFor < 0 || shownFor >= waits.stays;
        }),
      ),
    );
  });

  it("waits no longer than its patience once it was read", async () => {
    await fc.assert(
      fc.property(looks, waits, (looks, waits) =>
        followed(looks, waits).every(({ before, look, after }) => {
          if (before._tag === "Filling" || after._tag !== "Filling")
            return true;
          const longest = waits.patience + waits.stays;
          return showsAt(after, look, waits) <= after.readAt + longest;
        }),
      ),
    );
  });

  it("shows at once what is there before the outline", async () => {
    await fc.assert(
      fc.property(time, waits, (now, waits) => {
        fc.pre(now < waits.quiet);
        return isShown(next(start, { lack: "nothing", now }, waits));
      }),
    );
  });
});
