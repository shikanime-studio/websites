import type { Scene } from "./scenes";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { firstOf, gridRowsOf, rowOfPhoto } from "./grid-rows";

/** As many scenes as there are counts, each with so many photos. */
const sectionsWith = (counts: readonly number[]) =>
  counts.map((count, index) => {
    const scene: Scene = { number: index + 1, name: undefined, shots: [] };
    const first = counts.slice(0, index).reduce((sum, one) => sum + one, 0);
    return { scene, first, count };
  });
const counts = fc.array(fc.integer({ min: 1, max: 20 }), { maxLength: 8 });
const columns = fc.integer({ min: 1, max: 9 });

it("has every photo in one row, in order and with or without scenes", async () => {
  await fc.assert(
    fc.property(counts, columns, fc.boolean(), (each, wide, hasScenes) => {
      const total = each.reduce((sum, one) => sum + one, 0);
      const sections = hasScenes ? sectionsWith(each) : [];
      const rows = gridRowsOf(total, wide, sections);
      const places = rows.flatMap((row) =>
        row._tag === "photos"
          ? Array.from({ length: row.count }, (_, i) => row.first + i)
          : [],
      );
      expect(places).toEqual(Array.from({ length: total }, (_, i) => i));
      for (const row of rows)
        if (row._tag === "photos") expect(row.count).toBeLessThanOrEqual(wide);
      expect(rows.filter(({ _tag }) => _tag === "scene").length).toBe(
        sections.length,
      );
    }),
  );
});

it("finds the row of each photo again", async () => {
  await fc.assert(
    fc.property(counts, columns, (each, wide) => {
      const total = each.reduce((sum, one) => sum + one, 0);
      const rows = gridRowsOf(total, wide, sectionsWith(each));
      for (let index = 0; index < total; index++) {
        const row = rows[rowOfPhoto(rows, index)]!;
        expect(row._tag).toBe("photos");
        expect(index - firstOf(row)).toBeLessThan(wide);
        expect(index).toBeGreaterThanOrEqual(firstOf(row));
      }
    }),
  );
});
