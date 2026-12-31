import { NewsItemSchema } from "@shikanime-studio/accounts-sdk/news";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { positionNews, sortieNews, sortieNewsKinds } from "./news";

const { words: Words, path: Path } = NewsItemSchema.fields;

const sortie = fc.record({
  // As they were before, and as they are made now.
  id: fc.oneof(fc.integer({ min: 1 }).map(String), fc.uuid()),
  shareToken: fc.stringMatching(/^[a-f0-9]{24}$/),
  title: fc.string({ minLength: 1, maxLength: 600 }),
  startsLocal: fc.option(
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

describe("what people are told about a sortie", () => {
  it("can be told, whatever people named it, and opens it", async () => {
    await fc.assert(
      fc.property(kind, sortie, (kind, sortie) => {
        const { words, path } = sortieNews(kind, sortie);
        expect(Schema.is(Words)(words)).toBe(true);
        expect(Schema.is(Path)(path)).toBe(true);
        expect(path).toBe(`/s/${sortie.shareToken}`);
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

describe("what people are told about a position", () => {
  const positionKind = fc.constantFrom("arrived", "position_shared");
  const person = fc.record({
    id: fc.uuid(),
    name: fc.string(),
    since: fc.nat(Number.MAX_SAFE_INTEGER),
  });

  it("can be told, whatever people are called, and is told once", async () => {
    await fc.assert(
      fc.property(positionKind, sortie, person, (kind, sortie, person) => {
        const { words, path, replaces } = positionNews(kind, sortie, person);
        expect(Schema.is(Words)(words)).toBe(true);
        expect(Schema.is(Path)(path)).toBe(true);
        expect(replaces).toBe(false);
        expect(words.fr.body).toBe(words.en.body);
      }),
    );
  });

  it("has a key for each person, sortie, kind and time they begin", async () => {
    const about = fc.tuple(positionKind, sortie, person);
    await fc.assert(
      fc.property(about, about, (one, other) => {
        const isSame =
          one[0] === other[0] &&
          one[1].id === other[1].id &&
          one[2].id === other[2].id &&
          one[2].since === other[2].since;
        expect(positionNews(...one).key === positionNews(...other).key).toBe(
          isSame,
        );
      }),
    );
  });
});
