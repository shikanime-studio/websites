import { microsPerEuro } from "@shikanime-studio/accounts-sdk/prices";
import { languages } from "@shikanime-studio/design/i18n/languages";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { moneyOf } from "./money";

it("writes every amount in full, so that none looks free", async () => {
  await fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 100 * microsPerEuro }),
      fc.constantFrom(...languages.map(({ code }) => code)),
      (micros, language) => {
        const digits = moneyOf(micros, language).replace(/\D/g, "");
        const [whole = "", part = ""] = (micros / microsPerEuro)
          .toFixed(6)
          .split(".");
        const cents = part.replace(/0{1,4}$/, "");
        expect(digits).toBe(`${whole}${cents}`);
      },
    ),
  );
});
