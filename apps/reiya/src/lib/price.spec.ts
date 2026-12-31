import { formattingTag } from "@shikanime-studio/design/i18n";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { priceText, readPrice } from "./price";

/** One that is new, or never was, as well. */
const currency = fc.oneof(
  fc.constantFrom(...Intl.supportedValuesOf("currency")),
  fc.stringMatching(/^[A-Z]{3}$/),
);
const amount = fc.nat({ max: 10_000_000 }).map((cents) => cents / 100);
const price = fc
  .tuple(currency, amount, amount)
  .map(([currency, one, other]) => ({
    currency,
    from: Math.min(one, other),
    to: Math.max(one, other),
  }));
const tag = fc.constantFrom(...Object.values(formattingTag));
/** Text that is no currency, which would make a price with an amount after it. */
const words = fc.string().filter((text) => !/^[A-Z]{3} /.test(text));
const digits = (text: string) => text.replaceAll(/\D/g, "");

describe("a price", () => {
  it("is read back as it was written, alone or as a range", async () => {
    await fc.assert(
      fc.property(price, (price) => {
        const { currency, from, to } = price;
        expect(readPrice(`${currency} ${from}-${to}`)).toEqual(price);
        expect(readPrice(`${currency} ${from}`)).toEqual({
          currency,
          from,
          to: from,
        });
      }),
    );
  });

  it("is not guessed without a currency, or with the highest first", async () => {
    await fc.assert(
      fc.property(price, words, (price, text) => {
        const { currency, from, to } = price;
        expect(readPrice(String(from))).toBeNull();
        expect(readPrice(`${from}-${to}`)).toBeNull();
        expect(readPrice(`${currency} ${to + 1}-${from}`)).toBeNull();
        expect(readPrice(`${text}${from}`)).toBeNull();
      }),
    );
    expect(readPrice(null)).toBeNull();
  });

  it("keeps its currency and its amounts in every language", async () => {
    await fc.assert(
      fc.property(price, tag, ({ currency, from, to }, tag) => {
        const written = new Intl.NumberFormat(tag, {
          style: "currency",
          currency,
        });
        const sign = written
          .formatToParts(from)
          .find(({ type }) => type === "currency")?.value;
        const text = priceText({ currency, from, to }, tag);
        expect(text).toContain(sign);
        for (const amount of [from, to]) {
          expect(digits(text)).toContain(digits(written.format(amount)));
        }
        expect(priceText({ currency, from, to: from }, tag)).toBe(
          written.format(from),
        );
      }),
    );
  });
});
