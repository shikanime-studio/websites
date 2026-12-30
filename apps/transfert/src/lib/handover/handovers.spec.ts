import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isOver } from "./handovers";

const day = 24 * 60 * 60 * 1000;
const sentAs = fc.option(fc.stringMatching(/^[0-9a-z]{20}$/));

describe("what an app handed over", () => {
  it("waits for a day, and is known for as long as a link can last", async () => {
    await fc.assert(
      fc.property(
        ...[fc.nat(), fc.nat(60 * day), sentAs],
        (keptAt, age, sentAs) => {
          const lasts = sentAs === null ? day : 40 * day;
          expect(isOver({ keptAt, sentAs }, keptAt + age)).toBe(age > lasts);
        },
      ),
    );
  });
});
