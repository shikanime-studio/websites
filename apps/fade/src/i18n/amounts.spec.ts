import { Option } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { readAmount, useAmount } from "./amounts";
import { hookIn } from "./testing";

it("writes two decimals, with a comma in French", async () => {
  const [english, french] = [hookIn("en", useAmount), hookIn("fr", useAmount)];
  const setting = fc
    .integer({ min: -18000, max: 18000 })
    .map((hundredths) => hundredths / 100);
  await fc.assert(
    fc.property(setting, (value) => {
      expect(english(value)).toBe(value.toFixed(2));
      expect(french(value).replace(",", ".")).toBe(value.toFixed(2));
    }),
  );
  expect(french(-0)).toBe("0,00");
});

it("reads back what it writes, in every language", async () => {
  const setting = fc
    .integer({ min: -18000, max: 18000 })
    .map((hundredths) => hundredths / 100);
  const ways = (["en", "fr", "ja"] as const).map((language) =>
    hookIn(language, useAmount),
  );
  await fc.assert(
    fc.property(setting, fc.constantFrom(...ways), (value, write) => {
      const written = write(value);
      for (const typed of [written, ` ${written} `, written.replace("-", "−")])
        expect(Option.getOrNull(readAmount(typed))).toBeCloseTo(value, 9);
    }),
  );
});

it("reads a finite number or nothing, whatever is typed", async () => {
  await fc.assert(
    fc.property(fc.string({ unit: "binary" }), (typed) => {
      const read = readAmount(typed);
      expect(Option.isNone(read) || Number.isFinite(read.value)).toBe(true);
      if (!/\p{Number}/u.test(typed)) expect(Option.isNone(read)).toBe(true);
    }),
  );
});
