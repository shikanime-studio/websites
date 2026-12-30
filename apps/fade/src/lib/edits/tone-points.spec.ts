import type { PointsControl } from "@shikanime-studio/images";
import { curve, paramValues } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addPoint,
  Apart,
  movePoint,
  nearestPoint,
  removePoint,
  tonePoints,
  widestGap,
} from "./tone-points";

const controls = (curve.controls ?? []).filter(
  (control): control is PointsControl => control.kind === "points",
);
const defaults = paramValues(curve, {});
const hundredth = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);
const place = fc.record({ x: hundredth, y: hundredth });

/** A curve as it is after points were added, moved and taken away. */
const reached = fc
  .record({
    control: fc.constantFrom(...controls),
    steps: fc.array(
      fc.record({
        doing: fc.constantFrom("add", "add", "move", "remove"),
        slot: fc.nat(controls[0]!.points.length - 1),
        to: place,
      }),
      { maxLength: 20 },
    ),
    slid: fc.array(fc.double({ min: -0.5, max: 0.5, noNaN: true }), {
      ...{ minLength: 5, maxLength: 5 },
    }),
  })
  .map(({ control, steps, slid }) => {
    const start: Record<string, number> = {
      ...defaults,
      ...Object.fromEntries(
        control.over.points.map(({ param }, i) => [param, slid[i]!]),
      ),
    };
    const values = steps.reduce((now, { doing, slot, to }) => {
      const changes = {
        add: () => addPoint(control, now, to.x)?.changes,
        move: () => movePoint(control, now, slot, to),
        remove: () => removePoint(control, defaults, slot),
      }[doing]();
      return { ...now, ...changes };
    }, start);
    return { control, values };
  });

describe("tonePoints", () => {
  it("has both ends whatever was done, and all in range", async () => {
    await fc.assert(
      fc.property(reached, ({ control, values }) => {
        const points = tonePoints(control, values);
        expect(points.filter(({ kind }) => kind === "end")).toHaveLength(2);
        for (const { x, y } of points) {
          expect(x).toBeGreaterThanOrEqual(0);
          expect(x).toBeLessThanOrEqual(1);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(y).toBeLessThanOrEqual(1);
        }
        for (const [param, { min, max }] of Object.entries(curve.params)) {
          expect(values[param]).toBeGreaterThanOrEqual(min);
          expect(values[param]).toBeLessThanOrEqual(max);
        }
      }),
    );
  });
});

describe("addPoint", () => {
  it("adds one where it is asked for, and leaves the others", async () => {
    await fc.assert(
      fc.property(reached, hundredth, ({ control, values }, x) => {
        const before = tonePoints(control, values);
        const added = addPoint(control, values, x);
        if (!added) return;
        const after = tonePoints(control, { ...values, ...added.changes });
        expect(after).toHaveLength(before.length + 1);
        expect(after.find(({ slot }) => slot === added.slot)?.x).toBe(x);
        const others = after.filter(({ slot }) => slot !== added.slot);
        expect(others.map(({ slot, x }) => [slot, x])).toEqual(
          before.map(({ slot, x }) => [slot, x]),
        );
      }),
    );
  });

  it("finds room in the widest gap of a new curve until all are there", () => {
    for (const control of controls) {
      let values = defaults;
      for (let i = 2; i < control.points.length; i++) {
        const middle = widestGap(tonePoints(control, values));
        const added = addPoint(control, values, middle);
        expect(added).not.toBeNull();
        values = { ...values, ...added!.changes };
      }
      expect(tonePoints(control, values)).toHaveLength(control.points.length);
      expect(addPoint(control, values, 0.33)).toBeNull();
    }
  });
});

describe("movePoint", () => {
  it("never takes a point past another", async () => {
    await fc.assert(
      fc.property(
        reached,
        fc.nat(9),
        place,
        ({ control, values }, slot, to) => {
          const before = tonePoints(control, values);
          const changes = movePoint(control, values, slot, to);
          const after = tonePoints(control, { ...values, ...changes });
          expect(after.map((point) => point.slot)).toEqual(
            before.map((point) => point.slot),
          );
        },
      ),
    );
  });

  it("puts a point where it is asked to where there is room", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...controls), place, ({ ...control }, to) => {
        fc.pre(to.x >= Apart && to.x <= 1 - Apart);
        const { slot, changes } = addPoint(control, defaults, 0.5)!;
        const values = { ...defaults, ...changes };
        const moved = {
          ...values,
          ...movePoint(control, values, slot, to),
        };
        const point = tonePoints(control, moved).find(
          (one) => one.slot === slot,
        )!;
        expect(point.x).toBeCloseTo(to.x, 6);
        expect(point.y).toBeCloseTo(to.y, 4);
      }),
    );
  });
});

describe("removePoint", () => {
  it("leaves the straight line once all are gone", async () => {
    await fc.assert(
      fc.property(reached, ({ control, values }) => {
        const bare = control.points.reduce(
          (now, _, slot) => ({
            ...now,
            ...removePoint(control, defaults, slot),
          }),
          values,
        );
        for (const { x, y } of control.points) {
          expect([bare[x], bare[y]]).toEqual([defaults[x], defaults[y]]);
        }
      }),
    );
  });
});

describe("nearestPoint", () => {
  it("is within reach, and none is closer", async () => {
    await fc.assert(
      fc.property(
        reached,
        place,
        fc.double({ min: 0, max: 0.3, noNaN: true }),
        ({ control, values }, at, reach) => {
          const points = tonePoints(control, values);
          const away = points.map(({ x, y }) => Math.hypot(x - at.x, y - at.y));
          const near = nearestPoint(points, at, reach);
          const closest = Math.min(...away);
          expect(near !== undefined).toBe(closest <= reach);
          if (near) expect(away[points.indexOf(near)]).toBe(closest);
        },
      ),
    );
  });
});
