import { Schema } from "effect";

const Amount = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0));

/** What something costs, in the currency its maker asks for. */
export const Price = Schema.Struct({
  /**
   * "JPY". Any code goes: which ones a browser has a sign for depends on its
   * age, and the others are written as they are.
   */
  currency: Schema.String.check(Schema.isPattern(/^[A-Z]{3}$/)),
  from: Amount,
  /** The same as `from` when there is one price. */
  to: Amount,
}).check(
  Schema.makeFilter(
    ({ from, to }) => from <= to || "Expected the lowest price first",
  ),
);
export type PriceType = (typeof Price)["Type"];

const isPrice = Schema.is(Price);

const WRITTEN =
  /^(?<currency>[A-Z]{3}) (?<from>\d{1,12}(?:\.\d{1,4})?)(?:-(?<to>\d{1,12}(?:\.\d{1,4})?))?$/;

/**
 * Reads a price as the database keeps it: "JPY 1500", or "JPY 1500-3000". One
 * without its currency says nothing, so it is null like any other text.
 */
export function readPrice(text: string | null): PriceType | null {
  const { currency, from, to } = WRITTEN.exec(text ?? "")?.groups ?? {};
  const price = { currency, from: Number(from), to: Number(to ?? from) };
  return isPrice(price) ? price : null;
}

/** A price as the language of a tag writes it: "¥1,500", "1 500 ¥". */
export function priceText(
  { currency, from, to }: PriceType,
  tag: string,
): string {
  const format = new Intl.NumberFormat(tag, { style: "currency", currency });
  return from === to ? format.format(from) : format.formatRange(from, to);
}
