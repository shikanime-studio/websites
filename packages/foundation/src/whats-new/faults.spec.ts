import { languages } from "@shikanime-studio/design/i18n/languages";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { change, plan } from "../testings/changes";
import { changeFaults, planFaults } from "./faults";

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

  it("name a picture that a language doesn't describe", async () => {
    await fc.assert(
      fc.property(change, language, (one, code) => {
        const alt = { en: "a", fr: "b", ja: "c", [code]: " " };
        const picture = { src: "/picture.webp", alt };
        expect(changeFaults([{ ...one, picture }])).not.toEqual([]);
      }),
    );
  });
});

describe("the faults of the plans", () => {
  it("are none when each has all words, and else name it", async () => {
    await fc.assert(
      fc.property(
        fc.array(plan, { maxLength: 6 }),
        plan,
        language,
        fc.constantFrom("title", "text"),
        (all, one, code, part) => {
          expect(planFaults(all)).toEqual([]);
          const words = {
            ...one.words,
            [code]: { ...one.words[code], [part]: " " },
          };
          expect(planFaults([...all, { ...one, words }])).not.toEqual([]);
        },
      ),
    );
  });
});
