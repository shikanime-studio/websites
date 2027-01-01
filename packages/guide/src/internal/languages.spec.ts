import type { Told, Written } from "../page";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  firstLanguage,
  inLanguage,
  languageOf,
  withoutFirst,
  writtenFirst,
} from "./languages";

const name = fc.stringMatching(/^[a-z][a-z\d-]{0,9}$/);
const language = fc.constantFrom("fr", "ja", "de");

describe("the files of a page", () => {
  it("are one file for each language, next to the first", async () => {
    await fc.assert(
      fc.property(name, name, language, (folder, page, code) => {
        const first = `${folder}/${page}.md`;
        const translated = `${folder}/${page}.${code}.md`;
        expect(writtenFirst(translated)).toBe(first);
        expect(languageOf(translated)).toBe(code);
        expect(writtenFirst(first)).toBe(first);
        expect(languageOf(first)).toBe(firstLanguage);
      }),
    );
  });
});

describe("translations without their page", () => {
  const names = fc.uniqueArray(name, { maxLength: 8 });

  it("are found, and no other file is", async () => {
    await fc.assert(
      fc.property(names, names, language, (there, translated, code) => {
        const files = [
          ...there.map((page) => `${page}.md`),
          ...translated.map((page) => `${page}.${code}.md`),
        ];
        expect(withoutFirst(files)).toEqual(
          translated
            .filter((page) => !there.includes(page))
            .map((page) => `${page}.${code}.md`),
        );
      }),
    );
  });
});

describe("a page in a language", () => {
  const told = fc.string().map((title): Told => ({
    ...{ title, label: title },
    load: () => Promise.reject(new Error(title)),
  }));
  const written = fc
    .record({
      path: name,
      first: told,
      translations: fc.dictionary(language, told),
    })
    .map(({ first, ...rest }): Written => ({ ...rest, ...first }));

  it("is its translation, or what was written first", async () => {
    await fc.assert(
      fc.property(written, language, (page, code) => {
        const shown = inLanguage(page, code);
        const translation = page.translations[code];
        expect(shown.path).toBe(page.path);
        expect(shown.title).toBe((translation ?? page).title);
        expect(shown.load).toBe((translation ?? page).load);
        expect(shown.language).toBe(translation ? code : firstLanguage);
      }),
    );
  });
});
