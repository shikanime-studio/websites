import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addressFromGoogle,
  addressFromMap,
  Place,
  placeFromGoogle,
  placesFromGoogle,
  placesFromMap,
} from "./place";

const isPlace = Schema.is(Place);

const label = fc.string({ minLength: 1 });
const position = fc.record({
  lat: fc.double({ min: -90, max: 90, noNaN: true }),
  lon: fc.double({ min: -180, max: 180, noNaN: true }),
});

const suggestion = fc.record({
  text: label,
  placeId: fc.string({ minLength: 1 }),
});
const row = fc.record({ label, position, id: fc.integer({ min: 1 }) });

/** Nothing that these services say of a place. */
const junk = fc.oneof(
  fc.constant(null),
  fc.string(),
  fc.integer(),
  fc.record({ display_name: fc.integer(), placePrediction: fc.string() }),
);

/** `good` with junk between its items. */
const amid = <A>(good: readonly A[], bad: readonly unknown[]) => [
  ...bad,
  ...good.flatMap((item, at) => [item, ...bad.slice(at)]),
];

describe("places from outside", () => {
  it("are places, or nothing, whatever the answer is", async () => {
    await fc.assert(
      fc.property(fc.anything(), fc.string(), (answer, placeId) => {
        expect(placesFromGoogle(answer).every(isPlace)).toBe(true);
        expect(placesFromMap(answer).every(isPlace)).toBe(true);
        const place = placeFromGoogle(placeId, answer);
        expect(place === null || isPlace(place)).toBe(true);
        for (const address of [addressFromGoogle, addressFromMap]) {
          expect(address(answer)).toSatisfy(
            (text) => text === null || typeof text === "string",
          );
        }
      }),
    );
  });

  it("keeps each one Google suggests, and leaves the junk out", async () => {
    await fc.assert(
      fc.property(fc.array(suggestion), fc.array(junk), (good, bad) => {
        const suggestions = amid(
          good.map(({ text, placeId }) => ({
            placePrediction: { placeId, text: { text } },
          })),
          bad,
        );
        expect(placesFromGoogle({ suggestions })).toEqual(
          good.map(({ text, placeId }) => ({
            label: text,
            lat: null,
            lon: null,
            placeId,
          })),
        );
      }),
    );
  });

  it("keeps each one on the map, and leaves the junk out", async () => {
    await fc.assert(
      fc.property(fc.array(row), fc.array(junk), (good, bad) => {
        const rows = amid(
          good.map(({ label, position, id }) => ({
            display_name: label,
            lat: String(position.lat),
            lon: String(position.lon),
            place_id: id,
          })),
          bad,
        );
        expect(placesFromMap(rows)).toEqual(
          good.map(({ label, position, id }) => ({
            label,
            lat: Number(String(position.lat)),
            lon: Number(String(position.lon)),
            placeId: String(id),
          })),
        );
      }),
    );
  });

  it("reads the details and the address of a position", async () => {
    await fc.assert(
      fc.property(label, position, fc.string(), (name, { lat, lon }, id) => {
        expect(
          placeFromGoogle(id, {
            formattedAddress: name,
            location: { latitude: lat, longitude: lon },
          }),
        ).toEqual({ label: name, lat, lon, placeId: id });
        expect(
          addressFromGoogle({ results: [{ formatted_address: name }] }),
        ).toBe(name);
        expect(addressFromMap({ display_name: name })).toBe(name);
      }),
    );
  });
});
