import { languages } from "@shikanime-studio/design/i18n/languages";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { change } from "./change-fixture";
import { changeFaults } from "./faults";

const changes = fc.array(change, { maxLength: 6 });
const language = fc.constantFrom(...languages.map(({ code }) => code));

describe("the faults of the changes", () => {
  it("are none when each has a day and all words", async () => {
    await fc.assert(
      fc.property(changes, (all) => {
        expect(changeFaults(all)).toEqual([]);
      }),
    );
  });

  it("name a day that there is not", async () => {
    await fc.assert(
      fc.property(
        change,
        fc.constantFrom("2026-02-30", "2027-02-29", "2026-13-01", "2026-04-31"),
        (one, doneOn) => {
          expect(changeFaults([{ ...one, doneOn }])).toEqual([
            `${doneOn}: not a day`,
          ]);
        },
      ),
    );
  });

  it("name words that a language misses", async () => {
    await fc.assert(
      fc.property(
        change,
        language,
        fc.constantFrom("title", "text"),
        (one, code, part) => {
          const words = {
            ...one.words,
            [code]: { ...one.words[code], [part]: " " },
          };
          expect(changeFaults([{ ...one, words }])).not.toEqual([]);
        },
      ),
    );
  });
});
