import { NewsItemSchema } from "@shikanime-studio/accounts-sdk/news";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { downloadedNews, receivedNews } from "./news";

const { words: Words, path: Path } = NewsItemSchema.fields;

describe("the news of a first download", () => {
  it("names what was sent, once for each link, in every language", async () => {
    const name = fc.string({ minLength: 1, maxLength: 600 });
    await fc.assert(
      fc.property(fc.uuid(), fc.uuid(), name, (one, other, name) => {
        const news = downloadedNews(one, name);
        expect(Schema.is(Words)(news.words)).toBe(true);
        expect(Schema.is(Path)(news.path)).toBe(true);
        expect(news.replaces).toBe(false);
        const { en, fr, ja } = news.words;
        expect(new Set([en.title, fr.title, ja.title]).size).toBe(3);
        expect(name.startsWith(en.body.replace(/…$/, ""))).toBe(true);
        expect(downloadedNews(other, name).key === news.key).toBe(
          one === other,
        );
      }),
    );
  });
});

it("the news of files that were asked for names who sent them", async () => {
  const text = fc.string({ minLength: 1, maxLength: 200 });
  await fc.assert(
    fc.property(fc.uuid(), text, text, (id, from, title) => {
      const { words, path, replaces } = receivedNews(id, from, title);
      expect(Schema.is(Words)(words)).toBe(true);
      expect(Schema.is(Path)(path)).toBe(true);
      expect(path).toContain(id);
      expect(replaces).toBe(false);
      for (const { title, body } of [words.en, words.fr, words.ja]) {
        expect(title).toContain(from.slice(0, 40).trimEnd());
        expect(body.length).toBeGreaterThan(0);
      }
    }),
  );
});
