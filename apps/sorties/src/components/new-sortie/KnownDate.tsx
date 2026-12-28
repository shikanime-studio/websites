import type { ISODateTimeString } from "@astryxdesign/core/DateTimeInput";
import { DateTimeInput } from "@astryxdesign/core/DateTimeInput";
import { useWords } from "../../i18n/messages";
import { isDate } from "../../lib/planner/zone";

const WALL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const isWallTime = (text: string): text is ISODateTimeString =>
  WALL_TIME.test(text) && isDate(text.slice(0, 10));

/** The date and time, for those who have settled on one. */
export function KnownDate({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (date: string | null) => void;
}) {
  const t = useWords();
  return (
    <DateTimeInput
      hourFormat="24h"
      isOptional
      label={t("form.fieldDate")}
      onChange={(date) => {
        onChange(date ?? null);
      }}
      timeIncrement={15}
      timeOptionInterval={15}
      {...(value !== null && isWallTime(value) ? { value } : {})}
    />
  );
}
