import { formattingTag, languages } from "@shikanime-studio/design/i18n";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { momentIn } from "./moments";

const moment = fc
  .date({
    min: new Date("2000-01-01"),
    max: new Date("2100-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.getTime());
const tag = fc.constantFrom(
  ...languages.map(({ code }) => formattingTag[code]),
);

describe("momentIn", () => {
  it("has the day only when that is another one, and always the time", async () => {
    await fc.assert(
      fc.property(tag, moment, moment, (language, at, now) => {
        const day = new Intl.DateTimeFormat(language, { dateStyle: "short" });
        const time = new Intl.DateTimeFormat(language, { timeStyle: "short" });
        const said = momentIn(language, at, now);
        expect(said).toContain(time.format(at));
        expect(said.includes(day.format(at))).toBe(
          day.format(at) !== day.format(now),
        );
        expect(momentIn(language, at, at)).toBe(time.format(at));
      }),
    );
  });
});
