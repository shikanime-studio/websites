import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addressesIn,
  areRecipientsWrong,
  EmailLink,
  MaxRecipients,
} from "./recipients";

const word = fc.stringMatching(/^[a-z][a-z0-9]{0,8}$/);
const address = fc
  .tuple(word, word, fc.constantFrom("com", "studio", "co.jp"))
  .map(([name, host, end]) => `${name}@${host}.${end}`);
const gap = fc.constantFrom(" ", ", ", ",", ";", "\n", "\t", " ,\n ");
const written = <A>(parts: fc.Arbitrary<A>, maxLength = 30) =>
  fc.array(fc.tuple(parts, gap), { maxLength });

describe("addresses that someone writes", () => {
  it("are found whatever is between them, each once", async () => {
    await fc.assert(
      fc.property(written(address), fc.boolean(), (parts, isLoud) => {
        const text = parts.flat().join("");
        const all = [...new Set(parts.map(([one]) => one))];
        const found = addressesIn(isLoud ? text.toUpperCase() : text);
        expect(found).toEqual({ addresses: all, wrong: [] });
        expect(areRecipientsWrong(text)).toBe(all.length > MaxRecipients);
      }),
    );
  });

  it("are told apart from what is none, and nothing gets lost", async () => {
    await fc.assert(
      fc.property(
        written(
          fc.oneof(
            address,
            word,
            word.map((one) => `${one}@`),
          ),
          10,
        ),
        (parts) => {
          const text = parts.flat().join("");
          const { addresses, wrong } = addressesIn(text);
          const isWhole = (one: string) =>
            one.includes("@") && one.includes(".");
          const all = [...new Set(parts.map(([one]) => one))];
          expect(addresses).toEqual(all.filter(isWhole));
          expect(wrong).toEqual(all.filter((one) => !isWhole(one)));
          expect(areRecipientsWrong(text)).toBe(wrong.length > 0);
        },
      ),
    );
  });

  it("are taken by the server when the page says that they are right", async () => {
    const isTaken = Schema.is(EmailLink);
    await fc.assert(
      fc.property(
        fc.oneof(fc.string(), written(address).map(String)),
        (text) => {
          const { addresses } = addressesIn(text);
          fc.pre(addresses.length > 0);
          expect(isTaken({ addresses, language: "en" })).toBe(
            addresses.length <= MaxRecipients,
          );
        },
      ),
    );
  });
});
