const Units = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;

/** A size for people, in their language: `853B`, `1.2MB`. */
export function formatBytes(bytes: number, locale?: string): string {
  let value = bytes;
  let unit = 0;
  // Not 1024: 1023.96 would be written as "1,024".
  while (value >= 1023.95 && unit < Units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: Units[unit],
    unitDisplay: "narrow",
    maximumFractionDigits: 1,
  }).format(value);
}
