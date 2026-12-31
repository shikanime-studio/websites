import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import { formattingTag } from "@shikanime-studio/design/i18n/languages";
import { studioWords } from "@shikanime-studio/design/i18n/studio-words";

/** The one thing any app says when Cloudflare gives nothing more for free. */
export function capacityWords(
  { until }: OutOfCapacity,
  language: Language,
  /** Where the reader is, unless said otherwise. */
  timeZone?: string,
): string {
  const words = studioWords[language];
  if (until === null) return words.outOfCapacity;
  const time = new Intl.DateTimeFormat(formattingTag[language], {
    timeStyle: "short",
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(until);
  return words.outOfCapacityUntil.replace("{time}", () => time);
}
