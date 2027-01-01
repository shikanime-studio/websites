import { useLocale } from "@astryxdesign/core/i18n";
import { Option } from "effect";

/** The value of a setting, to two decimals, as the reader writes numbers. */
export function useAmount(): (value: number) => string {
  const format = new Intl.NumberFormat(useLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  // Adding 0 makes of -0 a plain 0.
  return (value) => format.format(value + 0);
}

/** An amount in dollars. What costs less than a cent is written in full. */
export function useDollars(): (amount: number) => string {
  const format = new Intl.NumberFormat(useLocale(), {
    ...{ style: "currency", currency: "USD" },
    ...{ minimumFractionDigits: 2, maximumFractionDigits: 4 },
  });
  return (amount) => format.format(amount);
}

const Spaces = /\s/g;
const Minuses = /[\u2212\u2010-\u2015\u30FC]/;
const Written = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/;

/**
 * The number that someone typed, with a point or a comma, whichever way their
 * keyboard writes digits and the minus. None for anything else.
 */
export function readAmount(typed: string): Option.Option<number> {
  const plain = typed
    .normalize("NFKC")
    .replace(Spaces, "")
    .replace(Minuses, "-")
    .replace(",", ".");
  return Written.test(plain) ? Option.some(Number(plain)) : Option.none();
}
