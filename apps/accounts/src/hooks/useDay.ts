import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";

/** Writes a day as the reader does. */
export function useDay() {
  const tag = formattingTag[useLanguage()];
  return (when: Date | string | number) =>
    new Date(when).toLocaleDateString(tag);
}
