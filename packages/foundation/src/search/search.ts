import type { ComponentType, ReactNode } from "react";
import type { Whereabouts } from "../pointing/whereabouts";
import { FullText, SearchText } from "@shikanime-studio/std";
import { usualFound, usualFoundInTexts } from "../usual";

/** Finding what is in an app, and what it does, by its name and its text. */

export interface SearchEntry {
  readonly id: string;
  readonly label: string;
  /** What kind of thing it is, over all of its kind. */
  readonly group: string;
  /** What tells it from others of its name. */
  readonly detail?: string | undefined;
  /** What it says, or what else is known of it, read with `FullText.read`. */
  readonly text?: FullText.Text | undefined;
  readonly icon?: ReactNode;
  /** The address, when it opens another app. */
  readonly leadsTo?: string;
  /** Not offered before something is typed: there are too many of its kind. */
  readonly isSearchedOnly?: boolean;
  /** What a number typed after its name can be, for a slider. */
  readonly range?: {
    readonly min: number;
    readonly max: number;
    readonly labelAt: (amount: number) => string;
  };
  /**
   * For what takes any words, such as a search of the server. It comes last,
   * with a label that has them, and only once there are some.
   */
  readonly taking?: (query: string) => Pick<SearchEntry, "label" | "run">;
  /** Where it is on the page, if it is anywhere. */
  readonly where?: Whereabouts;
  readonly run: (amount?: number) => void;
}

export interface SearchedProps {
  readonly children: (entries: readonly SearchEntry[]) => ReactNode;
}

/**
 * What an app has to find, which it reads only while the search is open. It
 * hands its entries to `children`.
 */
export type Searched = ComponentType<SearchedProps>;

/** An entry, with the number that was typed for it. */
export interface Found extends SearchEntry {
  readonly amount?: number;
  /** Where its text has what its name doesn't. */
  readonly excerpt?: readonly FullText.Piece[];
}

/** How many of each are shown at most. */
export interface Most {
  readonly most?: number;
  /** Of those that only their text tells of, as many texts have most words. */
  readonly mostInTexts?: number;
}

const NameAndAmount = /^(.*\S)\s+([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))$/;

/** What was typed: its words, and the words of each to look for in a text. */
type Asked = ReadonlyArray<{
  readonly word: string;
  readonly inText: readonly string[];
}>;

const asked = (query: string): Asked =>
  SearchText.words(query).map((word) => ({
    ...{ word, inText: FullText.wordsOf(word) },
  }));

/** How well a word fits the name of an entry. Lower is better. */
function distanceIn(entry: SearchEntry) {
  const label = SearchText.fold(entry.label);
  const starts = SearchText.words(label);
  const others = SearchText.words(`${entry.group} ${entry.detail ?? ""}`);
  return (word: string): number | null => {
    if (starts.some((start) => start.startsWith(word))) return 0;
    if (starts.some((start) => FullText.isWord(word, start))) return 1;
    if (label.includes(word)) return 2;
    return others.some((other) => other.startsWith(word)) ? 3 : null;
  };
}

/** More than all the words of a name can be away. */
const InText = 100;

interface Fit {
  /** Lower is better. */
  readonly by: number;
  /** What only the text of the entry has. */
  readonly inText: readonly string[];
}

/** Null if a word of the query is nowhere in the entry. */
function fit(
  words: Asked,
  entry: SearchEntry,
  weights: FullText.Weights,
): Fit | null {
  const distance = distanceIn(entry);
  const label = SearchText.fold(entry.label);
  let by = label.startsWith(words.map(({ word }) => word).join(" ")) ? 0 : 1;
  const missing: string[] = [];
  for (const { word, inText } of words) {
    const away = distance(word);
    by += away ?? InText;
    if (away !== null) continue;
    if (!entry.text || inText.length === 0) return null;
    missing.push(...inText);
  }
  if (!entry.text || missing.length === 0) return { by, inText: missing };
  const relevance = FullText.relevance(entry.text, missing, { weights });
  return relevance === null ? null : { by: by - relevance, inText: missing };
}

/**
 * "exposure 0.5" is a name and an amount, as is "exposition 0,5". Adding 0 makes
 * of -0 a plain 0.
 */
export function amountIn(
  query: string,
): { readonly name: string; readonly amount: number } | null {
  const typed = query.normalize("NFKC").trim();
  const [, name, amount = ""] = NameAndAmount.exec(typed) ?? [];
  if (name === undefined) return null;
  return { name, amount: Number(amount.replace(",", ".")) + 0 };
}

interface Candidate extends Fit {
  readonly entry: Found;
}

interface Question {
  readonly words: Asked;
  /** What was typed as a name and an amount, if it can be read so. */
  readonly typed: { readonly name: Asked; readonly amount: number } | null;
  readonly weights: FullText.Weights;
}

function questionOf(query: string, entries: readonly SearchEntry[]): Question {
  const words = asked(query);
  const amount = amountIn(query);
  const texts = entries.flatMap(({ text }) => text ?? []);
  return {
    words,
    typed: amount && { ...amount, name: asked(amount.name) },
    weights: FullText.weigh(
      texts,
      words.flatMap(({ inText }) => inText),
    ),
  };
}

/** An entry that fits, with the amount that was typed if it can be set. */
function candidate(
  entry: SearchEntry,
  { words, typed, weights }: Question,
): readonly Candidate[] {
  if (entry.taking) return [];
  const isSet = typed !== null && entry.range !== undefined;
  const found = fit(isSet ? typed.name : words, entry, weights);
  if (!found) return [];
  if (!isSet || !entry.range) return [{ ...found, entry }];
  const { min, max } = entry.range;
  const amount = Math.min(max, Math.max(min, typed.amount));
  return [{ ...found, entry: { ...entry, amount } }];
}

const withExcerpt = ({ entry, inText }: Candidate): Found =>
  entry.text && inText.length > 0
    ? { ...entry, excerpt: FullText.excerpt(entry.text, inText) }
    : entry;

/** What fits what was typed, best first. */
export function search(
  query: string,
  entries: readonly SearchEntry[],
  { most = usualFound, mostInTexts = usualFoundInTexts }: Most = {},
): readonly Found[] {
  const question = questionOf(query, entries);
  if (question.words.length === 0) {
    return entries.filter(
      ({ isSearchedOnly, taking }) => !isSearchedOnly && !taking,
    );
  }
  // Sorting is stable: those that fit as well stay in their order.
  const found = entries
    .flatMap((entry) => candidate(entry, question))
    .sort((a, b) => a.by - b.by);
  const byName = found.filter(({ inText }) => inText.length === 0);
  const byText = found.filter(({ inText }) => inText.length > 0);
  return [
    ...[...byName, ...byText.slice(0, mostInTexts)]
      .slice(0, most)
      .map(withExcerpt),
    ...entries.flatMap((entry) =>
      entry.taking ? [{ ...entry, ...entry.taking(query.trim()) }] : [],
    ),
  ];
}
