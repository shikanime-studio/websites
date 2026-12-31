import type { LucideIcon } from "lucide-react";
import type { Whereabouts } from "../pointing/whereabouts";
import { SearchText } from "@shikanime-studio/std";

/** Finding what can be done by its name, and setting a slider by typing. */

export interface SearchEntry {
  readonly id: string;
  readonly label: string;
  /** What kind of thing it is, over all of its kind. */
  readonly group: string;
  /** What tells it from others of its name. */
  readonly detail?: string | undefined;
  readonly icon?: LucideIcon;
  /** Not offered before something is typed: there are too many of its kind. */
  readonly isSearchedOnly?: boolean;
  /** What a number typed after its name can be, for a slider. */
  readonly range?: { readonly min: number; readonly max: number };
  /** Where it is on the page, if it is anywhere. */
  readonly where?: Whereabouts;
  readonly run: (amount?: number) => void;
}

/** An entry, with the number that was typed for it. */
export interface Found extends SearchEntry {
  readonly amount?: number;
}

const MostFound = 50;

const NameAndAmount = /^(.*\S)\s+([+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+))$/;

/** Lower is better. Null if a word of the query is nowhere in the entry. */
function distance(words: readonly string[], entry: SearchEntry): number | null {
  const label = SearchText.fold(entry.label);
  const starts = SearchText.words(label);
  const others = SearchText.words(`${entry.group} ${entry.detail ?? ""}`);
  let total = label.startsWith(words.join(" ")) ? 0 : 1;
  for (const word of words) {
    if (starts.some((start) => start.startsWith(word))) total += 0;
    else if (label.includes(word)) total += 2;
    else if (others.some((other) => other.startsWith(word))) total += 3;
    else return null;
  }
  return total;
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

/** What fits what was typed, best first. */
export function search(
  query: string,
  entries: readonly SearchEntry[],
): readonly Found[] {
  const words = SearchText.words(query);
  if (words.length === 0) {
    return entries.filter(({ isSearchedOnly }) => !isSearchedOnly);
  }
  const typed = amountIn(query);
  const found: Array<{ entry: Found; by: number }> = [];
  for (const entry of entries) {
    if (typed && entry.range) {
      const by = distance(SearchText.words(typed.name), entry);
      const { min, max } = entry.range;
      const amount = Math.min(max, Math.max(min, typed.amount));
      if (by !== null) found.push({ entry: { ...entry, amount }, by });
      continue;
    }
    const by = distance(words, entry);
    if (by !== null) found.push({ entry, by });
  }
  // Sorting is stable: those that fit as well stay in their order.
  return found
    .sort((a, b) => a.by - b.by)
    .slice(0, MostFound)
    .map(({ entry }) => entry);
}
