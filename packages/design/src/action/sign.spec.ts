import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { next, Sign, SignEvent } from "./sign";

const states = fc.constantFrom("rest", "doing", "done", "failed");
const ends = fc.constantFrom("done", "failed");
const events = fc.oneof(
  states.map((state) => SignEvent.Told({ state })),
  fc.constant(SignEvent.Seen()),
);
const words: Sign = Sign.Words();
const signs = fc.array(events).map((all) => all.reduce(next, words));

describe("what a button shows of its action", () => {
  it("is a ring exactly while it goes on", async () => {
    await fc.assert(
      fc.property(signs, states, (sign, state) => {
        const after = next(sign, SignEvent.Told({ state }));
        expect(after._tag === "Ring").toBe(state === "doing");
      }),
    );
  });

  it("is how it ended, once it went on, until that was seen", async () => {
    await fc.assert(
      fc.property(signs, ends, (sign, how) => {
        const end = [
          SignEvent.Told({ state: "doing" }),
          SignEvent.Told({ state: how }),
        ].reduce(next, sign);
        expect(end).toEqual(Sign.End({ how }));
        // An app that forgets the action doesn't take the sign away.
        expect(next(end, SignEvent.Told({ state: "rest" }))).toBe(end);
        expect(next(end, SignEvent.Seen())).toEqual(words);
      }),
    );
  });

  it("shows no end of an action that it never saw go on", async () => {
    const quiet = fc.constantFrom("rest", "done", "failed");
    await fc.assert(
      fc.property(fc.array(quiet), (all) => {
        const sign = all
          .map((state) => SignEvent.Told({ state }))
          .reduce(next, words);
        expect(sign).toBe(words);
      }),
    );
  });

  it("is the same object when it hears the same again", async () => {
    await fc.assert(
      fc.property(signs, events, (sign, event) => {
        const once = next(sign, event);
        expect(next(once, event)).toBe(once);
      }),
    );
  });
});
