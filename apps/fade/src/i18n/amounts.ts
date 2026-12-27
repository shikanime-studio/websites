import { useLocale } from "@astryxdesign/core/i18n";

/** The value of a setting, to two decimals, as the reader writes numbers. */
export function useAmount(): (value: number) => string {
  const format = new Intl.NumberFormat(useLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  // Adding 0 makes of -0 a plain 0.
  return (value) => format.format(value + 0);
}
