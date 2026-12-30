import type { Preset } from "./presets";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { filtersFor, isAsked, listPresets } from "./preset-list";
import { builtinPresets } from "./presets";

const text = fc.constantFrom("Travel", "Weddings");
const presets: fc.Arbitrary<Preset[]> = fc.uniqueArray(
  fc.record(
    {
      id: fc.uuid(),
      name: fc.string(),
      modules: fc.constant({}),
      group: text,
      origin: fc.constantFrom("silver", "softFilm"),
    },
    { requiredKeys: ["id", "name", "modules"] },
  ),
  { maxLength: 6, selector: ({ id }) => id },
);
/** The presets there are, and some of them, or of others that are gone. */
const kept = presets.chain((own) =>
  fc.record({
    own: fc.constant(own),
    favorites: fc.subarray([
      ...[...own, ...builtinPresets].map(({ id }) => id),
      "gone",
    ]),
  }),
);

describe("listPresets", () => {
  it("has each preset once, the favorites first", async () => {
    await fc.assert(
      fc.property(kept, ({ own, favorites }) => {
        const listed = listPresets(own, favorites);
        expect(listed).toHaveLength(own.length + builtinPresets.length);
        expect(new Set(listed.map(({ id }) => id))).toEqual(
          new Set([...own, ...builtinPresets].map(({ id }) => id)),
        );
        const marks = listed.map(({ isFavorite }) => isFavorite);
        const count = marks.filter(Boolean).length;
        expect(marks).toEqual(marks.map((_, index) => index < count));
        for (const { id, isFavorite, origin, source } of listed) {
          expect(isFavorite).toBe(favorites.includes(id));
          expect(source === "marketplace").toBe(origin !== undefined);
        }
      }),
    );
  });
});

describe("filtersFor", () => {
  it("offers all, and what shows some but not all of them", async () => {
    await fc.assert(
      fc.property(kept, ({ own, favorites }) => {
        const listed = listPresets(own, favorites);
        const [all, ...others] = filtersFor(listed);
        expect(listed.every((preset) => isAsked(all!, preset))).toBe(true);
        for (const filter of others) {
          const shown = listed.filter((preset) => isAsked(filter, preset));
          expect(shown.length).toBeGreaterThan(0);
          expect(shown.length).toBeLessThan(listed.length);
        }
        // Whoever named a group finds it.
        const groups = new Set(own.flatMap(({ group }) => group ?? []));
        const offered = others.flatMap((filter) =>
          filter._tag === "group" ? filter.group : [],
        );
        expect(new Set(offered)).toEqual(groups);
      }),
    );
  });
});
