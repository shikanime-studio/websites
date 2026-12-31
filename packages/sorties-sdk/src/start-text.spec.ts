import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { startText } from "./start-text";

const moment = fc
  .date({
    min: new Date("0001-01-01T00:00:00Z"),
    max: new Date("9999-12-31T23:59:59Z"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString());

describe("startText", () => {
  it("has the day as it is there, and never breaks", async () => {
    await fc.assert(
      fc.property(
        moment,
        fc.boolean(),
        fc.constantFrom("en-GB", "fr-FR", "ja-JP"),
        (at, hasTime, language) => {
          const text = startText(at.slice(0, hasTime ? 16 : 10), language);
          expect(text).toContain(String(Number(at.slice(8, 10))));
          if (hasTime) expect(text).toContain(`:${at.slice(14, 16)}`);
          else expect(text).not.toContain(":");
        },
      ),
    );
    await fc.assert(
      fc.property(fc.string(), (text) => {
        expect(() => startText(text, "en-GB")).not.toThrow();
      }),
    );
  });
});
