import type { Language } from "@shikanime-studio/design/i18n/languages";
import { microsPerEuro } from "@shikanime-studio/accounts-sdk/prices";

/**
 * An amount in euros, as the reader writes it. What costs less than a cent is
 * written in full, so that nothing that was taken looks free.
 */
export const moneyOf = (
  micros: number,
  language: Language,
  signDisplay: "auto" | "always" = "auto",
): string =>
  new Intl.NumberFormat(language, {
    style: "currency",
    currency: "EUR",
    signDisplay,
    maximumFractionDigits: 6,
  }).format(micros / microsPerEuro);

/** Whole euros, without the cents that they don't have. */
export const eurosOf = (euros: number, language: Language): string =>
  new Intl.NumberFormat(language, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(euros);
