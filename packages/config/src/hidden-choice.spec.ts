import { Linter } from "eslint";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hiddenChoice } from "./hidden-choice";

const linter = new Linter();
const isRefused = (code: string) => {
  const found = linter.verify(code, {
    plugins: { studio: { rules: { "hidden-choice": hiddenChoice } } },
    rules: { "studio/hidden-choice": "error" },
  });
  // What can't be read is no finding of the rule.
  expect(found.filter(({ fatal }) => fatal)).toEqual([]);
  return found.length > 0;
};

const many = fc.integer({ min: 2, max: 1_000_000 });
const unit = fc.constantFrom("millis", "seconds", "minutes", "hours", "days");

describe("the lint rule for what an app decides", () => {
  it("refuses a time, a size and a length in the code that uses them", async () => {
    await fc.assert(
      fc.property(many, many, unit, (some, more, unit) => {
        for (const code of [
          `Effect.timeout("${some} ${unit}")`,
          `const rest = ${some} * ${more};`,
          `const rest = ${some} * ${more} * 1000;`,
          `tell({ within: "1 minute" })`,
          `db.select().from(rows).limit(${some})`,
          `setTimeout(look, ${some})`,
          `window.setInterval(look, ${some})`,
        ]) {
          expect([code, isRefused(code)]).toEqual([code, true]);
        }
      }),
    );
  });

  it("lets by what is taken as an option, and how the code itself works", async () => {
    await fc.assert(
      fc.property(many, (some) => {
        for (const code of [
          "Effect.timeout(patience)",
          "const bytes = parts * size;",
          `const double = width * ${some};`,
          `const angle = (turn + bend) * ${some};`,
          "db.select().from(rows).limit(1)",
          "db.select().from(rows).limit(mostShown)",
          "setTimeout(look)",
          "setTimeout(look, 0)",
          "setTimeout(look, pause)",
          `const words = "${some} tickets";`,
          `const words = "Kept for ${some} days";`,
        ]) {
          expect([code, isRefused(code)]).toEqual([code, false]);
        }
      }),
    );
  });
});
