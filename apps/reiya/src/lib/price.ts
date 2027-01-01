import type { PriceType } from "@shikanime-studio/reiya-sdk/contract";
import { Price } from "@shikanime-studio/reiya-sdk/contract";
import { Schema } from "effect";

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

/** As the database keeps it: what `readPrice` reads. */
export const writePrice = ({ currency, from, to }: PriceType): string =>
  from === to ? `${currency} ${from}` : `${currency} ${from}-${to}`;

/** A price as the language of a tag writes it: "¥1,500", "1 500 ¥". */
export function priceText(
  { currency, from, to }: PriceType,
  tag: string,
): string {
  const format = new Intl.NumberFormat(tag, { style: "currency", currency });
  return from === to ? format.format(from) : format.formatRange(from, to);
}
