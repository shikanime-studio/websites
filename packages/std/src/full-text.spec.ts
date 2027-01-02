import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { excerpt, read, relevance, weigh, wordsOf } from "./full-text";

const word = fc.stringMatching(/^[a-zé]{3,9}$/);
const sentence = fc.array(word, { minLength: 1, maxLength: 60 });
const anything = fc.string({ unit: "grapheme", maxLength: 400 });

const isIn = (text: string, query: string) =>
  relevance(read(text), wordsOf(query)) !== null;
const shown = (text: string, query: string) =>
  excerpt(read(text), wordsOf(query));
const foundIn = (text: string, query: string) =>
  shown(text, query).flatMap((piece) => (piece.isFound ? [piece.text] : []));

describe("relevance", () => {
  it("finds every word of a text, half typed and in capitals", async () => {
    await fc.assert(
      fc.property(sentence, fc.nat(), fc.nat(), (words, at, cut) => {
        const one = words[at % words.length] ?? "";
        const text = words.join(" ");
        expect(isIn(text, one.toUpperCase())).toBe(true);
        expect(isIn(text, one.slice(0, 3 + (cut % one.length)))).toBe(true);
      }),
    );
  });

  it("needs all of the words", async () => {
    await fc.assert(
      fc.property(sentence, (words) => {
        expect(isIn(words.join(" "), `${words[0] ?? ""} 42`)).toBe(false);
      }),
    );
  });

  it("is above 0 and below 1, and grows with each time it is said", async () => {
    await fc.assert(
      fc.property(sentence, word, (words, asked) => {
        const others = words.filter((one) => !isIn(one, asked)).join(" ");
        const length = { usualLength: 80 };
        const by = (times: number) =>
          relevance(
            read(`${others} ${`${asked} `.repeat(times)}`),
            wordsOf(asked),
            length,
          ) ?? 0;
        expect(by(1)).toBeGreaterThan(0);
        expect(by(2)).toBeGreaterThan(by(1));
        expect(by(2)).toBeLessThan(1);
      }),
    );
  });

  it("goes more by what few texts have than by what all have", () => {
    const words = ["curve", "tone"];
    const said = ["tone tone tone curve", "tone curve curve curve"];
    const texts = [...said, "tone", "tone of a photo"].map(read);
    const weights = weigh(texts, words);
    const [often, rarely] = texts.map((text) =>
      relevance(text, words, { weights }),
    );
    expect(rarely).toBeGreaterThan(often ?? 1);
  });

  it("finds other forms of a word, and no other word", () => {
    const text = "Exporting photos, and how to remove noise. Retoucher l’image";
    for (const query of ["export photo", "exports", "removing", "images"]) {
      expect(isIn(text, query)).toBe(true);
    }
    for (const query of ["expose", "re", "no", "is"]) {
      expect(isIn(text, query)).toBe(false);
    }
  });

  it("finds Japanese, which has no spaces, also by what it is about", () => {
    const text = "編集した写真をファイルに書き出すことができます。";
    expect(isIn(text, "写真")).toBe(true);
    expect(isIn(text, "写真を書き出す")).toBe(true);
    expect(isIn(text, "動画を書き出す")).toBe(false);
    expect(foundIn(text, "写真を書き出す")).toEqual(["写真", "書", "出"]);
  });
});

describe("excerpt", () => {
  it("is a part of the text, whatever is in it", async () => {
    await fc.assert(
      fc.property(
        anything,
        anything,
        fc.integer({ min: 20, max: 200 }),
        (text, query, length) => {
          const { raw } = read(text);
          const pieces = excerpt(read(text), wordsOf(query), { length });
          const inside = pieces
            .map((piece) => piece.text)
            .join("")
            .replace(/^…/u, "")
            .replace(/…$/u, "");
          expect(raw).toContain(inside);
        },
      ),
    );
  });

  it("shows a word wherever it is, as it is written", async () => {
    await fc.assert(
      fc.property(sentence, sentence, (before, after) => {
        const text = [...before, "Éxposure42", ...after].join(" ");
        expect(foundIn(text, "exposure42")).toEqual(["Éxposure42"]);
      }),
    );
  });

  it("prefers where the words are together", () => {
    const text = `Noise. ${"Other things. ".repeat(20)}Remove the noise here.`;
    expect(foundIn(text, "remove noise")).toEqual(["Remove", "noise"]);
  });
});
