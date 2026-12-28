import type { Language } from "@shikanime-studio/design/i18n";
import type { ListedEffect } from "@shikanime-studio/effects/listed";
import type { OwnEffect } from "../effects/own-effects";

/** What the marketplace has, next to what someone already added of it. */

const Blank = /\s+/;

/** The line about it, in English where nobody translated it. */
export const aboutIn = ({ about }: ListedEffect, language: Language): string =>
  about[language] ?? about.en;

/** Those that every word of a search is somewhere in. */
export function searchListed(
  listed: readonly ListedEffect[],
  query: string,
  language: Language,
): readonly ListedEffect[] {
  const words = query.toLowerCase().split(Blank);
  return listed.filter((one) => {
    const said = [one.name, one.author, aboutIn(one, language)]
      .join(" ")
      .toLowerCase();
    return words.every((word) => said.includes(word));
  });
}

/** The marketplace's version of an effect, when it is not the one here. */
export const updateFor = (
  { origin }: OwnEffect,
  listed: readonly ListedEffect[],
): ListedEffect | undefined =>
  origin &&
  listed.find(({ id, source }) => id === origin.id && source !== origin.source);
