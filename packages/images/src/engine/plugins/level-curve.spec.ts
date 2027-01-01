import type { CurveControl } from "../plugin";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { levelCurveOf, LevelSteps, levelTable } from "./level-curve";

const level = fc.double({ min: 0, max: 1, noNaN: true });
const by = fc.double({ min: -1, max: 1, noNaN: true });

/** A curve with places for points at fortieths, some fixed and some added. */
const drawn = fc
  .record({
    axis: fc.constantFrom("hue", "tone", "saturation"),
    places: fc.uniqueArray(fc.nat(39), { minLength: 4, maxLength: 12 }),
    fixed: fc.integer({ min: 2, max: 4 }),
    heights: fc.array(by, { minLength: 12, maxLength: 12 }),
  })
  .map(({ axis, places, fixed, heights }) => {
    const points = places.map((place, i) => ({
      x: place / 40,
      y: heights[i]!,
      name: `p${i}`,
    }));
    const [own, added] = [points.slice(0, fixed), points.slice(fixed)];
    const control: CurveControl = {
      ...{ kind: "curve", label: "", axis },
      points: [
        ...own.map(({ name }, i) => ({
          ...{ param: name, at: i / 40, place: `${name}In` },
        })),
        { param: "gone", at: 1, place: "noneIn" },
      ],
      added: [
        ...added.map(({ name }) => ({ x: `${name}In`, y: `${name}Out` })),
        { x: "noneIn", y: "noneOut" },
      ],
    };
    const values: Record<string, number> = {
      ...{ noneIn: -1, noneOut: 1 },
      gone: 1,
      ...Object.fromEntries(
        own.flatMap(({ name, x, y }) => [
          [`${name}In`, x],
          [name, y],
        ]),
      ),
      ...Object.fromEntries(
        added.flatMap(({ name, x, y }) => [
          [`${name}In`, x],
          [`${name}Out`, y],
        ]),
      ),
    };
    return { axis, control, values, points };
  });

describe("levelCurveOf", () => {
  it("goes through every point, and never past the most", async () => {
    await fc.assert(
      fc.property(drawn, level, ({ control, values, points }, x) => {
        const at = levelCurveOf(control, values);
        for (const point of points) expect(at(point.x)).toBeCloseTo(point.y, 6);
        expect(Math.abs(at(x))).toBeLessThanOrEqual(1);
      }),
    );
  });

  it("keeps what is done to a place between the points beside it", async () => {
    await fc.assert(
      fc.property(drawn, fc.nat(11), level, by, (curve, pick, x, height) => {
        const { control, points } = curve;
        const flat = Object.fromEntries(
          Object.entries(curve.values).map(([name, value]) => [
            name,
            name.endsWith("In") ? value : 0,
          ]),
        );
        const { name, x: own } = points[pick % points.length]!;
        const pulled = name in flat ? name : `${name}Out`;
        const at = levelCurveOf(control, { ...flat, [pulled]: height });
        const others = points.map((point) => point.x).filter((o) => o !== own);
        const isAcross =
          others.some((o) => o >= Math.min(x, own) && o <= Math.max(x, own)) &&
          (curve.axis !== "hue" ||
            others.some((o) => o <= Math.min(x, own) || o >= Math.max(x, own)));
        if (isAcross) expect(at(x)).toBeCloseTo(0, 9);
      }),
    );
  });

  it("ends as it begins over the hues", async () => {
    await fc.assert(
      fc.property(drawn, ({ axis, control, values }) => {
        const at = levelCurveOf(control, values);
        if (axis === "hue") expect(at(1)).toBeCloseTo(at(0), 5);
      }),
    );
  });
});

describe("levelTable", () => {
  it("has each curve at its places, and nothing for one that is not", async () => {
    await fc.assert(
      fc.property(drawn, fc.nat(LevelSteps), ({ control, values }, i) => {
        const table = levelTable([control], values);
        expect(table).toHaveLength(LevelSteps + 1);
        const { x, y, z, w } = table[i]!;
        const at = levelCurveOf(control, values);
        expect(x).toBeCloseTo(at(i / LevelSteps), 6);
        expect([y, z, w]).toEqual([0, 0, 0]);
      }),
    );
  });
});
