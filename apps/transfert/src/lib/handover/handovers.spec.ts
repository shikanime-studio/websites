import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isOver } from "./handovers";

const sentAs = fc.option(fc.stringMatching(/^[0-9a-z]{20}$/));
const days = fc.integer({ min: 1, max: 60 }).map((many) => Duration.days(many));
const longest = Duration.toMillis(Duration.days(61));

describe("what an app handed over", () => {
  it("waits for who sends it, and is known for longer once it is sent", async () => {
    await fc.assert(
      fc.property(
        ...([fc.nat(), fc.nat(longest), sentAs, days, days] as const),
        (keptAt, age, sentAs, handedFor, outcomeFor) => {
          const lasts = sentAs === null ? handedFor : outcomeFor;
          expect(
            isOver({ keptAt, sentAs }, keptAt + age, { handedFor, outcomeFor }),
          ).toBe(age > Duration.toMillis(lasts));
        },
      ),
    );
  });
});
