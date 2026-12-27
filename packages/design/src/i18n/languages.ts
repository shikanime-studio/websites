/** Every language the studio speaks, in the order a menu lists them. */
export const languages = [
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "ja", label: "日本語" },
] as const;

export type Language = (typeof languages)[number]["code"];

/** What someone reads whose languages the studio does not speak. */
export const defaultLanguage: Language = "en";

/** The tag a date or a number is written with. */
export const formattingTag = {
  en: "en-GB",
  fr: "fr-FR",
  ja: "ja-JP",
} as const satisfies Record<Language, string>;

/** The studio's language for a tag such as `fr-CA`, if it speaks it. */
export function languageOf(tag: string): Language | undefined {
  const primary = tag.trim().toLowerCase().split("-")[0];
  return languages.find(({ code }) => code === primary)?.code;
}

/** The first of these tags that the studio speaks, from the best to the last. */
export function firstLanguage(tags: readonly string[]): Language | undefined {
  for (const tag of tags) {
    const language = languageOf(tag);
    if (language !== undefined) return language;
  }
  return undefined;
}

const qualityParameter = /^\s*q\s*=\s*([\d.]+)\s*$/i;

/** The tags of an `Accept-Language` header, from the best to the last. */
export function acceptedTags(header: string): string[] {
  return header
    .split(",")
    .map((part) => {
      const [tag = "", ...parameters] = part.split(";");
      const quality = parameters
        .map((parameter) => qualityParameter.exec(parameter)?.[1])
        .find((value) => value !== undefined);
      return { tag: tag.trim(), quality: Number(quality ?? 1) };
    })
    .filter(({ tag, quality }) => tag !== "" && quality > 0)
    .sort((a, b) => b.quality - a.quality)
    .map(({ tag }) => tag);
}
