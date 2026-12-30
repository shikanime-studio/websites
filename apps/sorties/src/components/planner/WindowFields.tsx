import type { WindowValue } from "../../lib/planner/planner";
import { DateInput } from "@astryxdesign/core/DateInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { MAX_WINDOW_DAYS } from "@shikanime-studio/sorties-sdk/contract";
import { Day } from "@shikanime-studio/std";
import { useWords } from "../../i18n/messages";
import { formatDuration } from "../../lib/format";
import { DURATIONS } from "../../lib/planner/planner";

/** The days to look for a date in, and how long it takes. */
export function WindowFields({
  value,
  onChange,
}: {
  value: WindowValue;
  onChange: (next: WindowValue) => void;
}) {
  const t = useWords();
  const lang = useLocale();
  // One that was set elsewhere stays in the list.
  const durations = [...new Set([...DURATIONS, value.durationMinutes])].sort(
    (a, b) => a - b,
  );
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <DateInput
        label={t("plan.from")}
        onChange={(windowStartsOn) => {
          if (windowStartsOn) onChange({ ...value, windowStartsOn });
        }}
        {...(Day.isDay(value.windowStartsOn)
          ? { value: value.windowStartsOn }
          : {})}
      />
      <NumberInput
        isIntegerOnly
        label={t("plan.days")}
        max={MAX_WINDOW_DAYS}
        min={1}
        onChange={(windowDays) => {
          onChange({ ...value, windowDays });
        }}
        value={value.windowDays}
      />
      <Selector
        label={t("plan.duration")}
        onChange={(minutes) => {
          onChange({ ...value, durationMinutes: Number(minutes) });
        }}
        options={durations.map((minutes) => ({
          label: formatDuration(minutes, lang),
          value: String(minutes),
        }))}
        value={String(value.durationMinutes)}
      />
    </div>
  );
}
