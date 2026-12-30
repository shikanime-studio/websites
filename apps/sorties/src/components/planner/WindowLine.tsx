import type { WindowValue } from "../../lib/planner/planner";
import { useLocale } from "@astryxdesign/core/i18n";
import { useWords } from "../../i18n/messages";
import { formatDay, formatDuration } from "../../lib/format";
import { dateRange } from "../../lib/planner/zone";

/** The days that are looked at, in one line. */
export function WindowLine({ value }: { value: WindowValue }) {
  const t = useWords();
  const lang = useLocale();
  const { windowStartsOn, windowDays, durationMinutes } = value;
  const last = dateRange(windowStartsOn, windowDays).at(-1) ?? windowStartsOn;
  return (
    <p className="text-secondary text-sm">
      {t("plan.window", {
        from: formatDay(windowStartsOn, lang),
        to: formatDay(last, lang),
        duration: formatDuration(durationMinutes, lang),
      })}
    </p>
  );
}
