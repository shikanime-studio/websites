import type { DateInputProps } from "@astryxdesign/core/DateInput";
import { DateInput } from "@astryxdesign/core/DateInput";
import { useLocale } from "@astryxdesign/core/i18n";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { useWords } from "../../i18n/messages";
import { formatDuration } from "../../lib/format";
import { DURATIONS, MAX_WINDOW_DAYS } from "../../lib/planner/planner";

export interface WindowValue {
  windowStart: string;
  windowDays: number;
  durationMinutes: number;
}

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
        onChange={(windowStart) => {
          if (windowStart) onChange({ ...value, windowStart });
        }}
        value={value.windowStart as NonNullable<DateInputProps["value"]>}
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
