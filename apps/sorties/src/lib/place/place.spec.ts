import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { Place, placeAt, placesFromPhoton, pointOf, typedPlace } from "./place";

const isPlace = Schema.is(Place);

const word = fc.stringMatching(/^[A-Z][a-z]{1,12}$/);
const lat = fc.double({ min: -90, max: 90, noNaN: true });
const lng = fc.double({ min: -180, max: 180, noNaN: true });
const properties = fc.record(
  { name: word, housenumber: word, street: word, city: word, country: word },
  { requiredKeys: ["name"] },
);
const found = fc.record({ properties, lat, lng });

/** Nothing that Photon says of a place. */
const junk = fc.oneof(
  fc.constant(null),
  fc.string(),
  fc.record({ geometry: fc.constant(null), properties }),
  // On no map.
  fc.record({
    geometry: fc.constant({ coordinates: [0, 91] }),
    properties,
  }),
  // Without a name.
  fc.record({
    geometry: fc.constant({ coordinates: [0, 0] }),
    properties: fc.constantFrom({}, { name: " " }, { housenumber: "3" }),
  }),
);

describe("places from Photon", () => {
  it("are places with a pin, whatever the answer is", async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.anything(),
          fc.record({ features: fc.anything() }),
          fc.record({ features: fc.array(junk) }),
        ),
        (answer) => {
          for (const place of placesFromPhoton(answer)) {
            expect(isPlace(place)).toBe(true);
            expect(place.label.trim()).not.toBe("");
            expect(pointOf(place)).not.toBeNull();
          }
        },
      ),
    );
  });

  it("are all there in their order, and the junk is not", async () => {
    await fc.assert(
      fc.property(fc.array(found), fc.array(junk), (good, bad) => {
        const features = [
          ...bad,
          ...good.flatMap(({ properties, lat, lng }, at) => [
            { properties, geometry: { coordinates: [lng, lat] } },
            ...bad.slice(at),
          ]),
        ];
        const places = placesFromPhoton({ features });
        expect(places.map(pointOf)).toEqual(
          good.map(({ lat, lng }) => ({ lat, lng })),
        );
        places.forEach(({ label }, at) => {
          const parts = label.split(", ");
          expect(parts[0]).toBe(good[at]?.properties.name);
          expect(new Set(parts).size).toBe(parts.length);
        });
      }),
    );
  });
});

describe("a place", () => {
  it("can be anything that was typed, without a pin", async () => {
    await fc.assert(
      fc.property(fc.string({ maxLength: 400 }), (text) => {
        const place = typedPlace(text);
        expect(place === null).toBe(text.trim() === "");
        if (!place) return;
        expect(isPlace(place)).toBe(true);
        expect(text).toContain(place.label);
        expect(place.label.length).toBeLessThanOrEqual(200);
        expect(pointOf(place)).toBeNull();
      }),
    );
  });

  it("stays where the pin was put", async () => {
    await fc.assert(
      fc.property(fc.record({ lat, lng }), (point) => {
        const place = placeAt(point);
        expect(isPlace(place)).toBe(true);
        expect(pointOf(place)).toEqual(point);
      }),
    );
    expect(pointOf(null)).toBeNull();
  });
});
