import type { PlotCurve, Values } from "./plot-points";
import {
  mixer,
  paramValues,
  saturation,
  curve as tones,
} from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { levelCurve } from "./level-points";
import { nearestPoint, widestGap } from "./plot-points";
import { toneCurve } from "./tone-points";

/** Every curve of Fade, by how it is pulled at with these values. */
const curves = [tones, mixer, saturation].flatMap((plugin) => {
  const defaults = paramValues(plugin, {});
  const { params, controls = [] } = plugin;
  return controls.flatMap((control) => {
    const made = (of: (values: Values) => PlotCurve) => ({
      ...{ params, defaults, of },
    });
    if (control.kind === "points") {
      return made((values) => toneCurve(control, values, defaults));
    }
    return control.kind === "curve"
      ? made((values) => levelCurve(control, values))
      : [];
  });
});

const hundredth = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);
const place = fc.record({ x: hundredth, y: hundredth });

/** A curve as it is after points were added, moved and taken away. */
const reached = fc
  .record({
    one: fc.constantFrom(...curves),
    steps: fc.array(
      fc.record({
        doing: fc.constantFrom("add", "add", "move", "remove"),
        pick: fc.nat(20),
        to: place,
      }),
      { maxLength: 25 },
    ),
  })
  .map(({ one, steps }) => {
    const values = steps.reduce((now: Values, { doing, pick, to }) => {
      const at = one.of(now);
      // All points of a level curve can be taken away.
      const { slot } = at.points[pick % at.points.length] ?? { slot: -1 };
      const changes = {
        add: () => at.add(to.x)?.changes,
        move: () => at.move(slot, to),
        remove: () => at.remove(slot),
      }[doing]();
      return { ...now, ...changes };
    }, one.defaults);
    return { ...one, values };
  });

describe("a curve that is pulled at", () => {
  it("only ever has points and values that it can have", async () => {
    await fc.assert(
      fc.property(reached, ({ of, values, params }) => {
        const { points } = of(values);
        for (const { x, y } of points) {
          for (const share of [x, y]) {
            expect(share).toBeGreaterThanOrEqual(0);
            expect(share).toBeLessThanOrEqual(1);
          }
        }
        for (const [param, { min, max }] of Object.entries(params)) {
          expect(values[param]).toBeGreaterThanOrEqual(min);
          expect(values[param]).toBeLessThanOrEqual(max);
        }
      }),
    );
  });

  it("goes through each of its points", async () => {
    await fc.assert(
      fc.property(reached, ({ of, values }) => {
        const { points, at } = of(values);
        for (const { x, y } of points) expect(at(x)).toBeCloseTo(y, 4);
      }),
    );
  });

  it("gets a point where it is asked for, and keeps the others", async () => {
    await fc.assert(
      fc.property(reached, hundredth, ({ of, values }, x) => {
        const before = of(values);
        const added = before.add(x);
        if (!added) return;
        const after = of({ ...values, ...added.changes });
        const own = after.points.find(({ slot }) => slot === added.slot)!;
        expect(own.x).toBe(x);
        // It is on the line, so nothing jumps.
        expect(Math.abs(own.y - before.at(x))).toBeLessThan(0.011);
        const rest = after.points.filter(({ slot }) => slot !== added.slot);
        expect(rest).toHaveLength(before.points.length);
        rest.forEach(({ slot, x: at, y }, i) => {
          const old = before.points[i]!;
          expect([slot, at]).toEqual([old.slot, old.x]);
          expect(y).toBeCloseTo(old.y, 4);
        });
      }),
    );
  });

  it("never lets a point go past another", async () => {
    await fc.assert(
      fc.property(reached, fc.nat(20), place, ({ of, values }, pick, to) => {
        const { points, move } = of(values);
        const { slot } = points[pick % points.length] ?? { slot: -1 };
        const after = of({ ...values, ...move(slot, to) });
        expect(after.points.map((point) => point.slot)).toEqual(
          points.map((point) => point.slot),
        );
      }),
    );
  });

  it("keeps only its ends once every point is taken away", async () => {
    await fc.assert(
      fc.property(reached, ({ of, values }) => {
        const bare = of(values).points.reduce(
          (now, { slot }) => ({ ...now, ...of(now).remove(slot) }),
          values,
        );
        const kinds = of(bare).points.map(({ kind }) => kind);
        expect(kinds.filter((kind) => kind !== "end")).toEqual([]);
      }),
    );
  });

  it("can be put back as it was at first, until it is", async () => {
    await fc.assert(
      fc.property(reached, ({ of, values, defaults }) => {
        const { restored } = of(values);
        expect({ ...values, ...restored }).toEqual(defaults);
        expect(of(defaults).restored).toBeNull();
      }),
    );
  });

  it("puts one point back where it was, and no other", async () => {
    await fc.assert(
      fc.property(reached, fc.nat(20), ({ of, values, defaults }, pick) => {
        const { points, putBack } = of(values);
        const { slot } = points[pick % points.length] ?? { slot: -1 };
        const after = { ...values, ...putBack(slot) };
        const isAtFirst = ({ slot: one }: { slot: number }) => one === slot;
        expect(of(after).points.find(isAtFirst)?.x).toBe(
          of(defaults).points.find(isAtFirst)?.x,
        );
        expect(Object.keys(putBack(slot)).length).toBeLessThanOrEqual(2);
      }),
    );
  });

  it("finds room in its widest gap until all points are there", () => {
    for (const { of, defaults } of curves) {
      let values: Values = defaults;
      for (let i = 0; i < 8; i++) {
        const { points, add } = of(values);
        const added = add(widestGap(points));
        expect(added).not.toBeNull();
        values = { ...values, ...added!.changes };
      }
      const { points, add } = of(values);
      expect(add(widestGap(points))).toBeNull();
    }
  });
});

describe("nearestPoint", () => {
  it("is within reach, and none is closer, on a plot of any height", async () => {
    const share = fc.double({ min: 0, max: 0.3, noNaN: true });
    const high = fc.double({ min: 0.3, max: 1, noNaN: true });
    await fc.assert(
      fc.property(reached, place, share, high, (one, at, reach, height) => {
        const { points } = one.of(one.values);
        const away = points.map(({ x, y }) =>
          Math.hypot(x - at.x, (y - at.y) * height),
        );
        const near = nearestPoint(points, at, reach, height);
        const closest = Math.min(...away);
        expect(near !== undefined).toBe(closest <= reach);
        if (near) expect(away[points.indexOf(near)]).toBe(closest);
      }),
    );
  });
});

describe("widestGap", () => {
  it("is in the middle of two points that are the furthest apart", async () => {
    await fc.assert(
      fc.property(reached, ({ of, values }) => {
        const { points } = of(values);
        const middle = widestGap(points);
        const room = Math.min(...points.map(({ x }) => Math.abs(x - middle)));
        points.slice(1).forEach(({ x }, i) => {
          expect(room).toBeGreaterThanOrEqual((x - points[i]!.x) / 2 - 1e-9);
        });
      }),
    );
  });
});
