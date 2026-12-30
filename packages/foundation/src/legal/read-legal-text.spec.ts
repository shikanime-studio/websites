import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { besideIt } from "./legal-markdown";
import { readLegalText } from "./read-legal-text";

const read = readLegalText(besideIt);

const words = fc.stringMatching(/^[A-Z][a-z]{1,9}( [a-z]{1,9}){0,3}$/);
const day = fc
  .date({
    min: new Date("2000-01-01"),
    max: new Date("2100-01-01"),
    noInvalidDate: true,
  })
  .map((date) => date.toISOString().slice(0, 10));
const file = "/legal/en/terms.md";

describe("a legal page", () => {
  it("has the title, the summary and the day of its file", async () => {
    await fc.assert(
      fc.asyncProperty(words, words, day, async (title, summary, updated) => {
        const source = `---\ntitle: ${title}\nsummary: ${summary}\nupdated: ${updated}\n---\n\n${title}\n`;
        expect(await Effect.runPromise(read(file, source))).toMatchObject({
          title,
          summary,
          updated,
        });
      }),
    );
  });

  it("is refused without one of them", async () => {
    await fc.assert(
      fc.asyncProperty(words, async (title) => {
        const source = `---\ntitle: ${title}\n---\n\n${title}\n`;
        const fault = await Effect.runPromise(Effect.flip(read(file, source)));
        expect(fault).toMatchObject({ _tag: "Unreadable", file });
      }),
    );
  });
});
