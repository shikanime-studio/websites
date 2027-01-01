import { Option, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CoordinatesText, PlaceQuery } from "./asked";

const space = fc.constantFrom("", " ", "\t", "\n ");
const readQuery = Schema.decodeUnknownOption(PlaceQuery);
const readCoordinates = Schema.decodeUnknownOption(CoordinatesText);

describe("what is asked about places", () => {
  it("is a few letters, without the spaces around them", async () => {
    await fc.assert(
      fc.property(space, fc.nat(150), space, (before, length, after) => {
        const text = "x".repeat(length);
        const isFit = length >= 3 && length <= 120;
        expect(readQuery(`${before}${text}${after}`)).toEqual(
          isFit ? Option.some(text) : Option.none(),
        );
      }),
    );
  });

  it("or the two numbers of a position", async () => {
    const number = fc.integer({ min: -9e6, max: 9e6 }).map((n) => n / 1e5);
    await fc.assert(
      fc.property(number, number, (lat, lon) => {
        fc.pre(!/e/.test(`${lat}${lon}`));
        const read = readCoordinates(`${lat},${lon}`);
        expect(Option.getOrNull(read)).toEqual([lat, lon]);
        expect(Option.isNone(readCoordinates(String(lat)))).toBe(true);
      }),
    );
  });
});
