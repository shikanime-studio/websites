import type { Letter } from "./letter";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { make } from "./letter";

const url = fc.webUrl({ validSchemes: ["https"], withQueryParameters: true });
/** What someone may write to be taken for the page itself. */
const words = fc.oneof(
  fc.string({ minLength: 1 }),
  fc.constantFrom(
    "<script>alert(1)</script>",
    '"><img src=x onerror=alert(1)>',
    "</p></body>",
    "&lt;b&gt;",
  ),
);

const letters: fc.Arbitrary<Letter> = fc.record({
  language: fc.constantFrom("en", "fr", "ja"),
  app: words,
  title: words,
  paragraphs: fc.array(words, { maxLength: 3 }),
  action: fc.record({ label: words, url }),
  notes: fc.array(
    fc.oneof(fc.record({ text: words }), fc.record({ text: words, url })),
    { maxLength: 3 },
  ),
});

const shownText = />([^<]*)</g;
const tagName = /<\/?([a-z1]+)/g;
const signs: Readonly<Record<string, string>> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};
const entity = /&(?:amp|lt|gt|quot|#39);/g;
const read = (html: string) =>
  html.replaceAll(entity, (found) => signs[found] ?? found);

describe("a letter", () => {
  it("says the same with and without styles", async () => {
    await fc.assert(
      fc.property(letters, (letter) => {
        const { html, text } = make(letter);
        const shown = read(
          Array.from(html.matchAll(shownText), ([, words]) => words).join("\n"),
        );
        for (const said of [
          letter.app,
          letter.title,
          ...letter.paragraphs,
          letter.action.label,
          ...letter.notes.map((note) => note.text),
        ]) {
          expect(shown).toContain(said);
          expect(text).toContain(said);
        }
        expect(text).toContain(letter.action.url);
      }),
    );
  });

  it("has no tag but its own, whatever is written in it", async () => {
    const own = "html head meta title body div p h1 a hr".split(" ");
    await fc.assert(
      fc.property(letters, (letter) => {
        const { html } = make(letter);
        const names = Array.from(html.matchAll(tagName), ([, name]) => name);
        expect(own).toEqual(expect.arrayContaining(names));
        const links = html.split("<a ").length - 1;
        expect(links).toBe(
          1 + letter.notes.filter(({ url }) => url !== undefined).length,
        );
      }),
    );
  });
});
