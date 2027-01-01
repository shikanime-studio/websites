import { Option } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import {
  artistDraft,
  isAddressOrNothing,
  itemDraft,
  readArtistDraft,
  readItemDraft,
} from "./written";

const name = fc.stringMatching(/^[a-z]{1,20}$/);
const site = fc
  .tuple(fc.domain(), fc.stringMatching(/^[a-z\d]{0,8}$/))
  .map(([domain, path]) => `https://${domain}/${path}`);

const item = fc.record({
  ...{ id: name, name, about: name, category: fc.option(name) },
  price: fc.option(
    fc
      .tuple(fc.constantFrom("EUR", "JPY"), fc.nat(1e6))
      .map(([currency, from]) => ({ currency, from, to: from })),
  ),
  shopUrl: fc.option(site),
  availability: fc.constantFrom("available", "unavailable"),
  state: fc.constant("shown" as const),
  pictures: fc.uniqueArray(
    fc.record({
      ...{ id: name, src: name },
      ...{ width: fc.nat(99), height: fc.nat(99) },
    }),
    { maxLength: 6, selector: ({ id }) => id },
  ),
});

it("writes a piece that nobody touched as it was", async () => {
  await fc.assert(
    fc.property(item, (piece) => {
      const { id, state, ...written } = piece;
      expect(readItemDraft(itemDraft(piece, "EUR"))).toEqual(
        Option.some({
          ...written,
          pictures: piece.pictures.map((picture) => picture.id),
        }),
      );
    }),
  );
});

it("takes the addresses of an artist with or without https", async () => {
  await fc.assert(
    fc.property(
      fc.array(fc.tuple(site, fc.boolean()), { maxLength: 6 }),
      (links) => {
        const typed = links
          .map(([url, isShort]) => (isShort ? url.slice(8) : url))
          .join("\n\n ");
        const draft = { ...artistDraft(null, "Aki"), links: typed };
        expect(Option.getOrThrow(readArtistDraft(draft)).links).toEqual(
          links.map(([url]) => url),
        );
      },
    ),
  );
});

it.each([
  "not an address",
  "not",
  "javascript:alert(1)",
  "https://a@b.example",
])("refuses %s as a page", (typed) => {
  expect(isAddressOrNothing(typed)).toBe(false);
});
