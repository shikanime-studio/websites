import type { PhotoPart } from "./people";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyPeople } from "../../testings/people";
import {
  coverOfPeople,
  FaceParts,
  FoundPeopleSchema,
  Full,
  HandParts,
  MostPoints,
  outlinesOf,
  PhotoParts,
} from "./people";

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

/** All that outlines can be of. */
const Outlined = [...FaceParts, ...HandParts];

describe("outlinesOf", () => {
  it("has each outline for its own part and person, and for everyone", async () => {
    await fc.assert(
      fc.property(anyPeople, fc.subarray([...Outlined]), (found, parts) => {
        const all = outlinesOf(found, { person: null, parts });
        const each = Array.from(
          { length: Math.max(1, found.count) },
          (_, one) => outlinesOf(found, { person: one, parts }),
        ).flat();
        expect(new Set(each)).toEqual(new Set(all));
        expect(each).toHaveLength(all.length);
        const rest = Outlined.filter((part) => !parts.includes(part));
        const others = outlinesOf(found, { person: null, parts: rest });
        expect(all.length + others.length).toBe(found.outlines.length);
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

  it("takes no outline with more points than can be drawn", async () => {
    await fc.assert(
      fc.property(anyPeople, fc.integer({ min: 1, max: 9 }), (found, more) => {
        const outline = (points: number) => ({
          ...{ person: 0, part: "eyes", soft: 0 },
          loops: [Array.from({ length: points }).fill([0, 0])],
        });
        const withOne = (points: number) =>
          isFound({ ...found, outlines: [outline(points)] });
        expect(withOne(MostPoints)).toBe(true);
        expect(withOne(MostPoints + more)).toBe(false);
      }),
    );
  });
});
