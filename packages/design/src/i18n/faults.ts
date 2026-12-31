import type { Catalogs } from "./catalogs";
import type { Language } from "./languages";
import { Struct } from "effect";
import { asksOthers, saysAi } from "./reserved-words";

// French puts a space before these, which must not break the line there.
const looseFrenchMark = / [:;?!»]|« /;

const blank = /\{\s*(\w+)\s*[,}]/g;

/** The names of the blanks in a message, however they are formatted. */
const blanksOf = (text: string): string[] =>
  Array.from(text.matchAll(blank), ([, name]) => name ?? "");

const listed = (names: Iterable<string>) =>
  [...new Set(names)].sort().join(", ");

export interface FaultOptions {
  /** Keys of messages that are of AI itself, such as the title of a job. */
  readonly ofAi?: readonly string[];
  /**
   * Finds the keys of messages that are about the assistant and don't name it,
   * such as those of a field where one asks it. Without it, "ask" is a fault in
   * every message that doesn't name the assistant.
   */
  readonly ofAssistant?: RegExp;
}

/** What is wrong with the marks of one message. */
function wordingFault(language: Language, text: string) {
  // An apostrophe right before a blank makes it plain text.
  if (text.includes("'{")) return "'{ hides a blank";
  if (language === "fr" && looseFrenchMark.test(text)) {
    return "needs a no-break space at its marks";
  }
  return undefined;
}

/**
 * What is wrong with an app's words: a message that one language misses, that
 * is empty, that leaves out one of the blanks of the English one, or that takes
 * a word kept for the assistant. Every app tests that there is nothing.
 */
export function catalogFaults(
  catalogs: Catalogs,
  { ofAi = [], ofAssistant }: FaultOptions = {},
): string[] {
  const english = catalogs.en;
  return Struct.keys(catalogs).flatMap((language) => {
    const words = catalogs[language];
    const keys = new Set([...Object.keys(english), ...Object.keys(words)]);
    return [...keys].flatMap((key) => {
      const model = english[key];
      const text = words[key];
      if (model === undefined) return [`${language} ${key}: not in English`];
      if (text === undefined) return [`${language} ${key}: missing`];
      if (text.trim() === "") return [`${language} ${key}: empty`];
      const wording = wordingFault(language, text);
      if (wording !== undefined) return [`${language} ${key}: ${wording}`];
      if (!ofAssistant?.test(key) && asksOthers({ language, key, text })) {
        return [`${language} ${key}: says "ask", which is for the assistant`];
      }
      if (saysAi(text) && !ofAi.includes(key)) {
        return [`${language} ${key}: says "AI", not "assistant"`];
      }
      const expected = listed(blanksOf(model));
      const actual = listed(blanksOf(text));
      return expected === actual
        ? []
        : [`${language} ${key}: has {${actual}}, not {${expected}}`];
    });
  });
}
