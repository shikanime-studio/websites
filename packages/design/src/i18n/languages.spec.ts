import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  acceptedTags,
  firstLanguage,
  languageOf,
  languages,
} from "./languages";

const spoken = fc.constantFrom(...languages.map(({ code }) => code));
const region = fc.constantFrom("", "-FR", "-CA", "-JP", "-Latn-GB");
const unspoken = fc.constantFrom("de", "ko", "pt-BR", "zh-Hans", "*", "eng");

describe("the language of a tag", () => {
  it("is the one it starts with, in any region and any case", async () => {
    await fc.assert(
      fc.property(spoken, region, fc.boolean(), (code, where, isUpper) => {
        const tag = `${code}${where}`;
        expect(languageOf(isUpper ? tag.toUpperCase() : tag)).toBe(code);
      }),
    );
  });

  it("is none for what the studio does not speak", async () => {
    await fc.assert(
      fc.property(unspoken, (tag) => {
        expect(languageOf(tag)).toBeUndefined();
      }),
    );
  });

  it("is the first one spoken in a list", async () => {
    await fc.assert(
      fc.property(
        fc.array(unspoken),
        spoken,
        fc.array(fc.oneof(spoken, unspoken)),
        (before, code, after) => {
          expect(firstLanguage([...before, code, ...after])).toBe(code);
        },
      ),
    );
  });
});

describe("the languages a browser accepts", () => {
  it("come from the best to the last, in whatever order they were sent", async () => {
    await fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.record({
            tag: fc.oneof(spoken, unspoken),
            quality: fc.integer({ min: 1, max: 1000 }),
          }),
          { selector: ({ quality }) => quality },
        ),
        (wanted) => {
          const header = wanted
            .map(({ tag, quality }) => `${tag};q=${String(quality / 1000)}`)
            .join(", ");
          expect(acceptedTags(header)).toEqual(
            [...wanted]
              .sort((a, b) => b.quality - a.quality)
              .map(({ tag }) => tag),
          );
        },
      ),
    );
  });

  it("count fully without a quality, and not at all with none", () => {
    expect(acceptedTags("de;q=0.9, fr, en;q=0")).toEqual(["fr", "de"]);
  });

  it("are read from anything without failing", async () => {
    await fc.assert(
      fc.property(fc.string(), (header) => {
        expect(() => firstLanguage(acceptedTags(header))).not.toThrow();
      }),
    );
  });
});
