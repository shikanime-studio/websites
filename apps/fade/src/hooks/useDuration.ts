import { useLocale } from "@astryxdesign/core/i18n";

/** A time in milliseconds, or in seconds once there are any. */
export function useDuration(): (millis: number) => string {
  const locale = useLocale();
  const format = (unit: string, value: number, digits: number) =>
    new Intl.NumberFormat(locale, {
      ...{ style: "unit", unit, maximumFractionDigits: digits },
    }).format(value);
  return (millis) =>
    millis < 1000
      ? format("millisecond", millis, 0)
      : format("second", millis / 1000, 1);
}
