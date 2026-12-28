import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../effects/own-effects";
import { listedEffects } from "@shikanime-studio/effects/listed";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { aboutIn, searchListed, updateFor } from "./marketplace";
import { plugins } from "./plugins";

const line = fc.string({ minLength: 1, maxLength: 20 });
const listed: fc.Arbitrary<ListedEffect> = fc.record({
  ...{ id: line, source: fc.string(), name: line, author: line },
  about: fc.record({ en: line, fr: line, ja: line }, { requiredKeys: ["en"] }),
});
const market = fc.uniqueArray(listed, { selector: ({ id }) => id });
const language = fc.constantFrom("en", "fr", "ja");

describe("the marketplace", () => {
  it.each(listedEffects)(
    "has $id under an id that Fade does not use",
    (one) => {
      expect(plugins.map(({ id }) => id)).not.toContain(one.id);
    },
  );
});

describe("aboutIn", () => {
  it("is in the language of the reader, or else in English", async () => {
    await fc.assert(
      fc.property(listed, language, (one, language) => {
        const own = one.about[language];
        expect(aboutIn(one, language)).toBe(own ?? one.about.en);
      }),
    );
  });
});

describe("searchListed", () => {
  it("finds each by any part of what is said about it", async () => {
    await fc.assert(
      fc.property(
        ...[market, language, fc.nat(), fc.nat()],
        (all, language, from, length) => {
          expect(searchListed(all, "", language)).toEqual(all);
          for (const one of all) {
            for (const said of [one.name, one.author, aboutIn(one, language)]) {
              const start = from % said.length;
              const part = said.slice(start, start + 1 + length);
              expect(searchListed(all, part, language)).toContain(one);
            }
          }
        },
      ),
    );
  });

  it("finds nothing for a word that nobody said", async () => {
    await fc.assert(
      fc.property(market, language, (all, language) => {
        expect(searchListed(all, "x".repeat(200), language)).toEqual([]);
      }),
    );
  });
});

describe("updateFor", () => {
  it("is there once the marketplace has another text of it", async () => {
    await fc.assert(
      fc.property(market, fc.string(), (all, before) => {
        for (const one of all) {
          const own: OwnEffect = {
            ...{ key: "", addedAt: 0, source: before },
            origin: { id: one.id, source: before },
          };
          const update = one.source === before ? undefined : one;
          expect(updateFor(own, all)).toBe(update);
          expect(updateFor({ ...own, origin: { ...one } }, all)).toBe(
            undefined,
          );
          const { origin: _, ...written } = own;
          expect(updateFor(written, all)).toBe(undefined);
        }
      }),
    );
  });
});
