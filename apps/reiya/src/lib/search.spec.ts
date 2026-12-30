import type { Card } from "@shikanime-studio/reiya-sdk/contract";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { searchCards } from "./search";

const image = { src: "/picture.jpg", width: 1, height: 1 };
const card: fc.Arbitrary<Card> = fc.record({
  id: fc.uuid(),
  title: fc.string(),
  status: fc.constantFrom("OPEN", "CLOSED", "WAITLIST"),
  // Few of them, so that some cards are there twice.
  href: fc.nat({ max: 9 }).map((item) => `/items/${item}`),
  images: fc.constant([image]),
  artist: fc.record({ name: fc.string(), avatar: fc.constant(image) }),
  rating: fc.nat({ max: 5 }),
  reviewCount: fc.nat(),
});
const cards = fc.array(card);
const nameOf = ({ name }: Card["artist"]) => name;
const holds = ({ title, artist }: Card, query: string) =>
  `${title}\n${artist.name}`.toLowerCase().includes(query.toLowerCase());

describe("a search among the cards", () => {
  it("finds a card by any part of its title or artist, in any case", async () => {
    const part = fc
      .tuple(cards, card, fc.boolean(), fc.nat(), fc.nat())
      .map(([others, one, byTitle, from, to]) => ({
        all: [one, ...others],
        one,
        part: (byTitle ? one.title : one.artist.name)
          .slice(...[from % 10, to % 10].sort((a, b) => a - b))
          .toLowerCase(),
      }));
    await fc.assert(
      fc.property(part, ({ all, one, part }) => {
        const found = searchCards(all, part, nameOf);
        expect(found).toContain(one);
        expect(searchCards(all, part.toUpperCase(), nameOf)).toEqual(found);
      }),
    );
  });

  it("adds what the server found, once and as it is", async () => {
    await fc.assert(
      fc.property(cards, cards, fc.string(), (all, byServer, query) => {
        const own = searchCards(all, query, nameOf);
        const found = searchCards(all, query, nameOf, byServer);
        expect(found.slice(0, own.length)).toEqual(own);
        expect(new Set(found.map(({ href }) => href))).toEqual(
          new Set([...own, ...byServer].map(({ href }) => href)),
        );
        expect(new Set(found.map(({ href }) => href)).size).toBe(found.length);
      }),
    );
  });

  it("finds each address once, in order, and nothing that does not match", async () => {
    await fc.assert(
      fc.property(cards, fc.string({ maxLength: 2 }), (all, query) => {
        fc.pre(!query.includes("\n"));
        const matching = all.filter((one) => holds(one, query));
        const found = searchCards(all, query, nameOf);
        expect(found.map(({ href }) => href)).toEqual([
          ...new Set(matching.map(({ href }) => href)),
        ]);
        expect(found.every((one) => matching.includes(one))).toBe(true);
      }),
    );
  });
});
