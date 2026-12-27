import type { Catalogs } from "./catalogs";

// French puts a space before these, which must not break the line there.
const looseFrenchMark = / [:;?!»]|« /;

const blank = /\{\s*(\w+)\s*[,}]/g;

/** The names of the blanks in a message, however they are formatted. */
const blanksOf = (text: string): string[] =>
  Array.from(text.matchAll(blank), ([, name]) => name ?? "");

const listed = (names: Iterable<string>) =>
  [...new Set(names)].sort().join(", ");

/**
 * What is wrong with an app's words: a message that one language misses, that
 * is empty, or that leaves out one of the blanks of the English one. Every app
 * tests that there is nothing.
 */
export function catalogFaults(catalogs: Catalogs): string[] {
  const english = catalogs.en;
  return Object.entries(catalogs).flatMap(([language, words]) => {
    const keys = new Set([...Object.keys(english), ...Object.keys(words)]);
    return [...keys].flatMap((key) => {
      const model = english[key];
      const text = words[key];
      if (model === undefined) return [`${language} ${key}: not in English`];
      if (text === undefined) return [`${language} ${key}: missing`];
      if (text.trim() === "") return [`${language} ${key}: empty`];
      // An apostrophe right before a blank makes it plain text.
      if (text.includes("'{")) return [`${language} ${key}: '{ hides a blank`];
      if (language === "fr" && looseFrenchMark.test(text)) {
        return [`${language} ${key}: needs a no-break space at its marks`];
      }
      const expected = listed(blanksOf(model));
      const actual = listed(blanksOf(text));
      return expected === actual
        ? []
        : [`${language} ${key}: has {${actual}}, not {${expected}}`];
    });
  });
}
