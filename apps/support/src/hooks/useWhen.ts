import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";

/** Writes a time, given in milliseconds, in the language of the page. */
export function useWhen() {
  const format = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (at: number) => format.format(at);
}
