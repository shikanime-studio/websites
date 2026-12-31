import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";

/**
 * Writes when a sortie begins, on the clock of its place, in the language of
 * the page: "Sat 6 Jun", with the hour when there is one.
 */
export function useSortieDate() {
  const tag = formattingTag[useLanguage()];
  return (startsLocal: string): string => {
    const hasTime = startsLocal.includes("T");
    return new Intl.DateTimeFormat(tag, {
      ...{ weekday: "short", day: "numeric", month: "short" },
      ...(hasTime && { hour: "2-digit", minute: "2-digit" }),
      // Read as if it were there, so that no other clock moves it.
      timeZone: "UTC",
    }).format(new Date(hasTime ? `${startsLocal}Z` : `${startsLocal}T00:00Z`));
  };
}
