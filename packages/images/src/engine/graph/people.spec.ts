import type { PhotoPart } from "./people";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { coverOfPeople, FoundPeopleSchema, Full, PhotoParts } from "./people";
import { anyPeople } from "./people-fixture";

const someParts = fc.subarray([...PhotoParts]);
const anyone = fc.option(fc.nat({ max: 5 }));
const isFound = Schema.is(FoundPeopleSchema);

const added = (...covers: ReadonlyArray<Uint8Array>) =>
  Array.from(covers[0]!, (_, at) =>
    covers.reduce((sum, cover) => sum + cover[at]!, 0),
  );

describe("coverOfPeople", () => {
  it("covers all of the photo with every part of everyone", async () => {
    await fc.assert(
      fc.property(anyPeople, (found) => {
        const cover = coverOfPeople(found, { person: null, parts: PhotoParts });
        expect(cover.every((amount) => amount === Full)).toBe(true);
      }),
    );
  });

  it("adds up over the parts, whatever their order", async () => {
    await fc.assert(
      fc.property(anyPeople, anyone, someParts, (found, person, parts) => {
        const rest = PhotoParts.filter((part) => !parts.includes(part));
        const coverOf = (sought: readonly PhotoPart[]) =>
          coverOfPeople(found, { person, parts: sought });
        expect(added(coverOf(parts), coverOf(rest))).toEqual(
          added(coverOf(PhotoParts)),
        );
        expect(coverOf([...parts].reverse())).toEqual(coverOf(parts));
      }),
    );
  });

  it("gives every place to one person, and the backdrop to nobody", async () => {
    await fc.assert(
      fc.property(anyPeople, someParts, anyone, (found, parts, person) => {
        const theirs = parts.filter((part) => part !== "backdrop");
        const none = new Uint8Array(found.people.length);
        const each = Array.from({ length: found.count }, (_, one) =>
          coverOfPeople(found, { person: one, parts: theirs }),
        );
        if (found.count > 0) {
          expect(added(none, ...each)).toEqual(
            added(coverOfPeople(found, { person: null, parts: theirs })),
          );
        }
        const backdrop = { person, parts: ["backdrop" as const] };
        expect(coverOfPeople(found, backdrop)).toEqual(
          coverOfPeople(found, { ...backdrop, person: null }),
        );
        const nobody = { person: found.count, parts: theirs };
        expect(coverOfPeople(found, nobody)).toEqual(none);
      }),
    );
  });
});

describe("foundPeopleSchema", () => {
  it("takes maps only of the size they say they are", async () => {
    await fc.assert(
      fc.property(anyPeople, fc.integer({ min: 1, max: 9 }), (found, more) => {
        expect(isFound(found)).toBe(true);
        const longer = (map: Uint8Array) => new Uint8Array(map.length + more);
        expect(isFound({ ...found, people: longer(found.people) })).toBe(false);
        expect(isFound({ ...found, parts: longer(found.parts) })).toBe(false);
        expect(isFound({ ...found, width: found.width + more })).toBe(false);
      }),
    );
  });
});
