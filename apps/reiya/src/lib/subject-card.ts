import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import type { SubjectCard } from "@shikanime-studio/sdk/subjects";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { MostFacts, MostPictures } from "@shikanime-studio/sdk/subjects";
import { wordIn } from "../i18n/messages";
import { conventionAddress, readWebsite } from "./conventions";

const itemsText = (language: Language, count: number): string => {
  const tag = formattingTag[language];
  const isOne = new Intl.PluralRules(tag).select(count) === "one";
  return wordIn(language, isOne ? "subject.one" : "subject.other").replace(
    "{count}",
    new Intl.NumberFormat(tag).format(count),
  );
};

/** What other apps show of a convention, such as a sortie that goes to it. */
export function conventionCard(
  convention: ConventionType,
  language: Language,
): SubjectCard {
  const { slug, name, days, place, timezone, point, booths, merch } =
    convention;
  return {
    kind: wordIn(language, "convention.kicker"),
    title: name,
    path: conventionAddress(slug),
    days,
    timezone,
    place,
    point,
    notes: [
      ...(days === null ? [wordIn(language, "convention.daysTbd")] : []),
      ...(booths.length === 0 ? [wordIn(language, "convention.noBooths")] : []),
    ],
    facts: booths.slice(0, MostFacts).map((booth) => ({
      label: booth.name,
      value: itemsText(language, booth.itemCount),
    })),
    pictures:
      merch.length === 0
        ? null
        : {
            label: wordIn(language, "convention.merch"),
            items: merch.slice(0, MostPictures).map(({ title, images }) => ({
              title,
              // A row can hold anything, and one bad picture is no reason to
              // leave out the card.
              image: readWebsite(images[0]?.src ?? null),
            })),
          },
  };
}
