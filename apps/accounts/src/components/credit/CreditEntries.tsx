import type { CreditEntry } from "@shikanime-studio/accounts-sdk/own-credit";
import { Text } from "@astryxdesign/core/Text";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { useWords } from "../../i18n/messages";
import { moneyOf } from "../../lib/credit/money";

/** What was added and taken, the newest first. */
export function CreditEntries({
  entries,
}: {
  entries: readonly CreditEntry[];
}) {
  const t = useWords();
  const language = useLanguage();
  const day = new Intl.DateTimeFormat(language, { dateStyle: "medium" });
  return (
    <ul aria-label={t("credit.entries")} className="flex flex-col gap-2">
      {entries.map(({ id, reason, amountMicros, at }) => (
        <li key={id} className="flex items-baseline justify-between gap-4">
          <span className="flex min-w-0 flex-col">
            <Text size="sm">{t(`credit.${reason}`)}</Text>
            <Text size="sm" color="secondary">
              {day.format(at)}
            </Text>
          </span>
          <Text size="sm" hasTabularNumbers>
            {moneyOf(amountMicros, language, "always")}
          </Text>
        </li>
      ))}
    </ul>
  );
}
