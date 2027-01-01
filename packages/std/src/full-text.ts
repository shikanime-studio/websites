import { fold } from "./search-text";
import {
  usualEdge,
  usualExcerptLength,
  usualLead,
  usualTextLength,
} from "./usual";

/** A text that was read once, to be looked through as often as needed. */
export interface Text {
  readonly raw: string;
  /** How often each word of it is there, folded. */
  readonly counts: ReadonlyMap<string, number>;
  /** All of it, folded, for what is written without spaces. */
  readonly folded: string;
  readonly length: number;
}

/** A piece of an excerpt. What was looked for stands by itself. */
export interface Piece {
  /** Where it begins in the text, which no other piece does. */
  readonly at: number;
  readonly text: string;
  readonly isFound: boolean;
}

interface Range {
  readonly start: number;
  readonly end: number;
}

const Word = /[\p{L}\p{N}\p{M}]+/gu;
const Blanks = /\s+/g;
/** Written without spaces between the words. */
const Unspaced =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const MarkAlone = /^\p{M}/u;
/** What carries the sense of a Japanese phrase, without what joins it. */
const Carrying = /[\p{Script=Han}\p{Script=Katakana}ー]+/gu;
/** A letter with its marks, which fold together. */
const Letter = /\P{M}\p{M}*/gu;
/** Endings of English and French, the longest first. */
const Ending = /(?:ements?|ings?|ers?|ed|es|ez|e|s|x)$/;
/** Shorter than this, a word is taken as it is. */
const ShortestStem = 4;
/** From here on, a word may be the beginning of a longer one. */
const ShortestBeginning = 3;

/** What a word has in common with its other forms: `export`, `exporting`. */
const stem = (word: string): string => {
  const short = word.replace(Ending, "");
  return short.length < ShortestStem ? word : short;
};

/** Whether a word is another, begins it, or is a form of it. All are folded. */
export const isWord = (asked: string, word: string): boolean => {
  if (word === asked) return true;
  // Forms of a word begin alike, and this is far quicker than taking endings.
  if (!word.startsWith(asked.slice(0, ShortestStem))) return false;
  if (asked.length < ShortestBeginning) return false;
  return word.startsWith(asked) || stem(word) === stem(asked);
};

/** Reads a text once, for all that is asked of it later. */
export function read(raw: string): Text {
  const plain = raw.replace(Blanks, " ").trim();
  const folded = fold(plain);
  const words = folded.match(Word) ?? [];
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return { raw: plain, counts, folded, length: words.length };
}

/** The words to find in a text for what someone typed. */
export const wordsOf = (query: string): readonly string[] => [
  ...new Set(fold(query).match(Word)),
];

const timesIn = (folded: string, part: string): number =>
  folded.split(part).length - 1;

/** How often a word is in a text, in any of its forms. */
function countOf(text: Text, asked: string): number {
  if (Unspaced.test(asked)) {
    const whole = timesIn(text.folded, asked);
    const parts = asked.match(Carrying);
    if (whole > 0 || !parts) return whole;
    return Math.min(...parts.map((part) => timesIn(text.folded, part)));
  }
  let count = 0;
  for (const [word, times] of text.counts) {
    if (isWord(asked, word)) count += times;
  }
  return count;
}

/** How much each word tells, by the word. One that is everywhere tells little. */
export type Weights = ReadonlyMap<string, number>;

/** What each word tells among these texts. The fewer have it, the more. */
export const weigh = (
  texts: readonly Text[],
  words: readonly string[],
): Weights =>
  new Map(
    words.map((word) => {
      const having = texts.filter((text) => countOf(text, word) > 0).length;
      const rarity = (texts.length - having + 0.5) / (having + 0.5);
      return [word, Math.log(1 + rarity)];
    }),
  );

/** How much of the length of a text counts, and how soon a word is enough. */
const [LengthWeight, Enough] = [0.75, 1.2];

interface Weighing {
  readonly usualLength?: number;
  /** From `weigh`. Without them every word tells as much. */
  readonly weights?: Weights;
}

/**
 * How much a text is about some words, above 0 and below 1. Null when one of
 * them is not in it. A word that is there twice says more than once, in a short
 * text more than in a long one.
 */
export function relevance(
  text: Text,
  words: readonly string[],
  { usualLength = usualTextLength, weights = new Map() }: Weighing = {},
): number | null {
  if (words.length === 0) return null;
  const size = 1 - LengthWeight + (LengthWeight * text.length) / usualLength;
  let [total, most] = [0, 0];
  for (const word of words) {
    const count = countOf(text, word);
    if (count === 0) return null;
    const weight = weights.get(word) ?? 1;
    total += (weight * count) / (count + Enough * size);
    most += weight;
  }
  return total / most;
}

/** The text folded letter by letter, and where each comes from. */
function traced(raw: string) {
  let folded = "";
  const from: number[] = [];
  for (const { 0: letter, index } of raw.matchAll(Letter)) {
    const plain = fold(letter);
    folded += plain;
    for (let at = 0; at < plain.length; at += 1) from.push(index);
  }
  from.push(raw.length);
  return { folded, from };
}

/** Where a part is, as often as it is there. */
function placesOf(folded: string, part: string): readonly Range[] {
  const places: Range[] = [];
  let start = folded.indexOf(part);
  while (start !== -1) {
    places.push({ start, end: start + part.length });
    start = folded.indexOf(part, start + part.length);
  }
  return places;
}

/** Where a word is in a folded text, in any of its forms. */
function rangesOf(folded: string, asked: string): readonly Range[] {
  if (!Unspaced.test(asked)) {
    return Array.from(folded.matchAll(Word))
      .filter(([word]) => isWord(asked, word))
      .map(({ 0: word, index }) => ({
        start: index,
        end: index + word.length,
      }));
  }
  const whole = placesOf(folded, asked);
  if (whole.length > 0) return whole;
  return (asked.match(Carrying) ?? []).flatMap((part) =>
    placesOf(folded, part),
  );
}

interface Found extends Range {
  readonly word: string;
}

/** What is found, in the order of the text, and no letter of it twice. */
function findAll(raw: string, words: readonly string[]): readonly Found[] {
  const { folded, from } = traced(raw);
  const all = words
    .flatMap((word) =>
      rangesOf(folded, word).map(({ start, end }) => ({
        ...{ word, start: from[start] ?? 0, end: from[end] ?? raw.length },
      })),
    )
    .sort((a, b) => a.start - b.start || b.end - a.end);
  let end = 0;
  return all.filter((one) => {
    const isApart = one.start >= end && one.end > one.start;
    if (isApart) end = one.end;
    return isApart;
  });
}

/** The first place where most of the words are close together. */
function bestStart(found: readonly Found[], length: number): number {
  let [best, most] = [0, 0];
  found.forEach(({ start }, index) => {
    const near = new Set<string>();
    for (const one of found.slice(index)) {
      if (one.end > start + length) break;
      near.add(one.word);
    }
    if (near.size > most) [best, most] = [start, near.size];
  });
  return best;
}

/** Whether a letter would be cut in two here. */
const isInsideLetter = (raw: string, at: number): boolean => {
  const next = raw.codePointAt(at);
  if (next === undefined) return false;
  const isLowHalf = next >= 0xdc00 && next <= 0xdfff;
  return isLowHalf || MarkAlone.test(String.fromCodePoint(next));
};

const wholeLetters = (raw: string, at: number): number => {
  let here = at;
  while (here > 0 && isInsideLetter(raw, here)) here -= 1;
  return here;
};

/** The part of a text to show: from the start of a word to the end of one. */
function windowAt(raw: string, found: number, length: number): Range {
  const wanted = Math.max(0, found - usualLead);
  const space = raw.indexOf(" ", wanted);
  const isNear = space !== -1 && space < found;
  const start =
    wanted === 0 ? 0 : isNear ? space + 1 : wholeLetters(raw, wanted);
  const last = start + length;
  if (last >= raw.length) return { start, end: raw.length };
  const gap = raw.lastIndexOf(" ", last);
  const end = gap > last - usualEdge && gap > found ? gap : last;
  return { start, end: wholeLetters(raw, end) };
}

/** Stands for what is left out. */
const cut = (at: number): Piece => ({ at, text: "…", isFound: false });

/** The words to show. Short ones, such as "a", only when there are no others. */
function telling(words: readonly string[]): readonly string[] {
  const long = words.filter(
    (word) => word.length >= ShortestBeginning || Unspaced.test(word),
  );
  return long.length > 0 ? long : words;
}

/** The part of a text where the words are, with them apart from the rest. */
export function excerpt(
  { raw }: Text,
  words: readonly string[],
  { length = usualExcerptLength }: { readonly length?: number } = {},
): readonly Piece[] {
  const found = findAll(raw, telling(words));
  const { start, end } = windowAt(raw, bestStart(found, length), length);
  const pieces: Piece[] = start > 0 ? [cut(start - 1)] : [];
  const add = (from: number, to: number, isFound: boolean) => {
    if (to > from)
      pieces.push({ at: from, text: raw.slice(from, to), isFound });
  };
  let at = start;
  for (const one of found) {
    if (one.start < at || one.end > end) continue;
    add(at, one.start, false);
    add(one.start, one.end, true);
    at = one.end;
  }
  add(at, end, false);
  return end < raw.length ? [...pieces, cut(end)] : pieces;
}
