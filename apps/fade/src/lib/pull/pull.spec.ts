import type {
  CurveControl,
  PointsControl,
  RenderPlugin,
  Rgb,
} from "@shikanime-studio/images";
import type { Went } from "./pull";
import {
  curve,
  mixer,
  paramValues,
  saturation,
} from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { placeOnCurve, plotCurveOf } from "../edits/curve-picks";
import { directionOf } from "../edits/wheel";
import { findPlugin } from "../plugins/plugins";
import { gripCurve, gripOf, undoOf, wheelFor } from "./pull";
import { offerOf, Offers } from "./targets";

interface Known<C> {
  readonly plugin: RenderPlugin;
  readonly control: C;
}

const controls = [curve, mixer, saturation].flatMap((plugin: RenderPlugin) =>
  (plugin.controls ?? []).map((control) => ({ plugin, control })),
);
const levels = controls.flatMap(({ plugin, control }): Known<CurveControl>[] =>
  control.kind === "curve" ? [{ plugin, control }] : [],
);
const tones = controls.flatMap(({ plugin, control }): Known<PointsControl>[] =>
  control.kind === "points" ? [{ plugin, control }] : [],
);
const wheels = findPlugin("wheels")!;

const part = fc.integer({ min: 0, max: 255 }).map((value) => value / 255);
const color: fc.Arbitrary<Rgb> = fc.tuple(part, part, part);
const way = fc.integer({ min: -100, max: 100 }).map((value) => value / 100);
const went: fc.Arbitrary<Went> = fc.record({ across: way, up: way });
const Still: Went = { across: 0, up: 0 };

/** Sliders of a curve, each anywhere. */
const settings = ({ plugin, control }: Known<CurveControl>) =>
  fc.tuple(...control.points.map(() => way)).map((values) =>
    paramValues(plugin, {
      [plugin.id]: Object.fromEntries(
        control.points.map(({ param }, i) => [param, values[i]!]),
      ),
    }),
  );

const known = fc
  .constantFrom(...levels)
  .chain((one) => fc.tuple(fc.constant(one), settings(one)));

describe("a curve over hues or saturation", () => {
  const heightAt = (
    { plugin, control }: Known<CurveControl>,
    values: Readonly<Record<string, number>>,
    x: number,
  ) => plotCurveOf(plugin, control, values).at(x);

  it("goes up at the color with the pointer, and down with it", async () => {
    await fc.assert(
      fc.property(known, color, went, ([one, values], picked, to) => {
        const grip = gripCurve(one.plugin, one.control, values, picked);
        const x = placeOnCurve(one.control, picked);
        if (!grip || x === null) return;
        const after = { ...values, ...grip.pull(to).changes };
        const more = heightAt(one, after, x) - heightAt(one, values, x);
        const asked = to.across + to.up;
        // Values are kept to hundredths, and a small one may not show.
        if (asked > 0.1) expect(more).toBeGreaterThan(-0.02);
        if (asked < -0.1) expect(more).toBeLessThan(0.02);
      }),
    );
  });

  it("changes no more than the points on both sides of the color", async () => {
    await fc.assert(
      fc.property(known, color, went, ([one, values], picked, to) => {
        const grip = gripCurve(one.plugin, one.control, values, picked);
        // A point is set with its place, which stays the same.
        const changes = Object.entries(grip?.pull(to).changes ?? {}).filter(
          ([param, value]) => values[param] !== value,
        );
        expect(changes.length).toBeLessThanOrEqual(2);
        for (const [param, value] of changes) {
          const spec = one.plugin.params[param]!;
          expect(value).toBeGreaterThanOrEqual(spec.min);
          expect(value).toBeLessThanOrEqual(spec.max);
        }
      }),
    );
  });

  it("follows the pointer all the way where there is room", async () => {
    const some = fc.constantFrom(...levels);
    const near = fc.integer({ min: -60, max: 60 }).map((value) => value / 100);
    await fc.assert(
      fc.property(some, color, near, (one, picked, up) => {
        const values = paramValues(one.plugin, {});
        const grip = gripCurve(one.plugin, one.control, values, picked);
        const pulled = grip?.pull({ across: 0, up });
        if (pulled?.reading.kind !== "level") return;
        // Values are kept to hundredths.
        expect(Math.abs(pulled.reading.level - up)).toBeLessThan(0.05);
      }),
    );
  });
});

describe("a tone curve", () => {
  it("has the tone where the pointer took it, with one point more", async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...tones),
        color,
        went,
        ({ plugin, control }, picked, to) => {
          const values = paramValues(plugin, {});
          const grip = gripCurve(plugin, control, values, picked)!;
          const after = { ...values, ...grip.pull(to).changes };
          const { points } = plotCurveOf(plugin, control, after);
          const point = points.find(({ slot }) => slot === grip.slot)!;
          const asked = point.x + to.across + to.up;
          const reached = Math.min(1, Math.max(0, asked));
          expect(point.y).toBeCloseTo(reached, 1);
          expect(points.length).toBeLessThanOrEqual(3);
        },
      ),
    );
  });

  it("takes the same point again for the same color, however often", async () => {
    const pulls = fc.array(went, { minLength: 2, maxLength: 20 });
    await fc.assert(
      fc.property(
        fc.constantFrom(...tones),
        color,
        pulls,
        ({ plugin, control }, picked, all) => {
          const slots = new Set<number | undefined>();
          all.reduce(
            (values, to) => {
              const grip = gripCurve(plugin, control, values, picked)!;
              slots.add(grip.slot);
              return { ...values, ...grip.pull(to).changes };
            },
            paramValues(plugin, {}),
          );
          expect(slots.size).toBe(1);
        },
      ),
    );
  });
});

describe("the wheels", () => {
  const target = { kind: "wheels", module: wheels.id } as const;

  it("go the way of the pointer, the brighter the color the later", async () => {
    await fc.assert(
      fc.property(color, went, (picked, to) => {
        const values = paramValues(wheels, {});
        const grip = gripOf(wheels, target, values, picked)!;
        const { reading } = grip.pull(to);
        if (reading.kind !== "hue" || reading.amount < 0.1) return;
        const { x, y } = directionOf(reading.hue);
        const length = Math.hypot(to.across, to.up);
        // As much the same way as hundredths of a turn can say.
        expect((x * to.across - y * to.up) / length).toBeGreaterThan(0.98);
      }),
    );
  });

  it("are for black, the middle and white", () => {
    const named = [0, 0.5, 1].map(
      (gray) => wheelFor(wheels, [gray, gray, gray])?.label,
    );
    expect(named).toEqual(["Lift", "Gamma", "Gain"]);
  });
});

describe("offers", () => {
  it("each is found again, and has something to hold in its module", () => {
    for (const offer of Offers) {
      expect(offerOf(offer.target)).toBe(offer);
      const plugin = findPlugin(offer.target.module)!;
      const red: Rgb = [0.8, 0.2, 0.2];
      const grip = gripOf(plugin, offer.target, paramValues(plugin, {}), red);
      expect(grip).not.toBeNull();
    }
  });

  it("nothing is left of one that is taken back", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...Offers), color, went, (offer, of, to) => {
        const plugin = findPlugin(offer.target.module)!;
        const values = paramValues(plugin, {});
        const grip = gripOf(plugin, offer.target, values, of);
        if (!grip) return;
        const pulled = { ...values, ...grip.pull(to).changes };
        expect({ ...pulled, ...undoOf(grip, values) }).toEqual(values);
        expect(Object.keys(undoOf(grip, values))).toEqual(
          Object.keys(grip.pull(Still).changes),
        );
      }),
    );
  });
});
