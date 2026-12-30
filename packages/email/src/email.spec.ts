import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Address } from "./email";
import { addresses } from "./internal/emails";

const isAddress = Schema.is(Address);

describe("an address", () => {
  it("is one that people have", async () => {
    await fc.assert(
      fc.property(addresses, (address) => {
        expect(isAddress(address)).toBe(true);
      }),
    );
  });

  it("is never two, nor one with a name or a line end in it", async () => {
    await fc.assert(
      fc.property(
        addresses,
        addresses,
        fc.constantFrom(",", ";", " ", ", ", "\n", "\r\nBcc: ", " <", "@"),
        (one, other, between) => {
          expect(isAddress(`${one}${between}${other}`)).toBe(false);
        },
      ),
    );
  });
});
