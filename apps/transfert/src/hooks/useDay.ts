import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";

/** Writes the day of a time from the server, in the language of the page. */
export function useDay(): (time: string | number) => string {
  const format = new Intl.DateTimeFormat(formattingTag[useLanguage()], {
    dateStyle: "medium",
  });
  return (time) => format.format(new Date(time));
}
