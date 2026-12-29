import { NewsItemSchema } from "@shikanime-studio/app/news";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { sortieNews, sortieNewsKinds } from "./news";

const { words: Words, path: Path } = NewsItemSchema.fields;

const sortie = fc.record({
  // As they were before, and as they are made now.
  id: fc.oneof(fc.integer({ min: 1 }).map(String), fc.uuid()),
  title: fc.string({ minLength: 1, maxLength: 600 }),
  shootingDate: fc.option(
    fc
      .date({
        min: new Date("2000-01-01"),
        max: new Date("2100-01-01"),
        noInvalidDate: true,
      })
      .map((date) => date.toISOString().slice(0, 10)),
  ),
});
const kind = fc.constantFrom(...sortieNewsKinds);
const by = fc.option(fc.string({ maxLength: 600 }), { nil: undefined });

describe("what people are told about a sortie", () => {
  it("can be told, whatever people named it, and opens it", async () => {
    await fc.assert(
      fc.property(kind, sortie, by, (kind, sortie, by) => {
        const { words, path } = sortieNews(kind, sortie, by);
        expect(Schema.is(Words)(words)).toBe(true);
        expect(Schema.is(Path)(path)).toBe(true);
        expect(path).toBe(`/sorties/${sortie.id}`);
        const titles = [words.en.title, words.fr.title, words.ja.title];
        expect(new Set(titles).size).toBe(3);
      }),
    );
  });

  it("never takes the place of news about another sortie", async () => {
    await fc.assert(
      fc.property(kind, sortie, kind, sortie, (a, one, b, other) => {
        fc.pre(one.id !== other.id);
        expect(sortieNews(a, one).key).not.toBe(sortieNews(b, other).key);
      }),
    );
  });
});
