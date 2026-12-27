import * as fc from "fast-check";
import { expect, it } from "vitest";
import { useAmount } from "./amounts";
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
