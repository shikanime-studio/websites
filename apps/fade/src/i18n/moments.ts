import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";

/** When something was, as short as it can be: only the time if it was today. */
export function momentIn(tag: string, at: number, now: number): string {
  const day = new Intl.DateTimeFormat(tag, { dateStyle: "short" });
  const isToday = day.format(at) === day.format(now);
  return new Intl.DateTimeFormat(tag, {
    ...(!isToday && { dateStyle: "short" }),
    timeStyle: "short",
  }).format(at);
}

export function useMoment() {
  const tag = formattingTag[useLanguage()];
  return (at: number): string => momentIn(tag, at, Date.now());
}
