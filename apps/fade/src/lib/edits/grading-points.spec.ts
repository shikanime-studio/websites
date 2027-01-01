import {
  curve,
  mixer,
  paramValues,
  saturation,
  slidersOf,
} from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findPlugin } from "../plugins/plugins";
import {
  asAtFirst,
  curveParamsOf,
  curvePointsIn,
  isThere,
  isUsable,
  placeIn,
  pointOfWheel,
  pointPlacedBy,
  restOf,
  trackOf,
  wheelWith,
  without,
} from "./grading-points";
import { toneStrip } from "./tone-strip";

const colorTone = findPlugin("colorTone")!;
const plugins = [curve, mixer, saturation, colorTone];
const wheels = (colorTone.controls ?? []).flatMap((control) =>
  control.kind === "wheel" ? [control] : [],
);
const tones = wheels.flatMap((wheel) => {
  const { place, ...point } = pointOfWheel(wheel, colorTone);
  return place === undefined ? [] : [{ ...point, place }];
});

const group = fc.constantFrom(curve, mixer, saturation).chain((plugin) =>
  fc.record({
    plugin: fc.constant(plugin),
    name: fc.constantFrom(
      ...Object.values(plugin.params).map((spec) => spec.group ?? ""),
    ),
    defaults: fc.constant(paramValues(plugin, {})),
    pick: fc.nat(20),
  }),
);

describe("curvePointsIn", () => {
  it("has a slider for each point that is there, from left to right", async () => {
    await fc.assert(
      fc.property(group, ({ plugin, name, defaults, pick }) => {
        const points = curvePointsIn(plugin, name, defaults);
        const point = points[pick % points.length];
        fc.pre(point !== undefined);
        const bare = { ...defaults, ...without(point) };
        expect(curvePointsIn(plugin, name, bare)).toEqual(
          points.filter((one) => one !== point && one.param !== point.param),
        );
        const back = { ...bare, ...asAtFirst(point) };
        expect(back).toEqual(defaults);
      }),
    );
  });

  it("leaves no slider of a point out of what curves have", () => {
    for (const plugin of plugins) {
      const values = paramValues(plugin, {});
      const held = curveParamsOf(plugin);
      const groups = new Set(
        Object.values(plugin.params).map((spec) => spec.group ?? ""),
      );
      const shown = [...groups].flatMap((name) =>
        curvePointsIn(plugin, name, values).map(({ param }) => param),
      );
      const sliders = slidersOf(plugin).map(([param]) => param);
      expect(shown.sort()).toEqual(
        sliders.filter((param) => held.has(param)).sort(),
      );
    }
  });
});

describe("restOf", () => {
  it("is where a placed point of a tone curve is on its line", async () => {
    const at = fc.integer({ min: 1, max: 99 }).map((value) => value / 100);
    await fc.assert(
      fc.property(at, (x) => {
        const values = { ...paramValues(curve, {}), allPoint1In: x };
        const point = curvePointsIn(curve, "All", values).find(
          ({ number }) => number === 1,
        )!;
        expect(restOf(curve, point, values)).toBe(x);
        expect(trackOf(curve, point, values)).toHaveLength(5);
      }),
    );
  });
});

describe("wheels", () => {
  it("have sliders once they are there", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...wheels), fc.boolean(), (wheel, isOn) => {
        const point = pointOfWheel(wheel, colorTone);
        const values = {
          ...paramValues(colorTone, {}),
          [wheel.place!]: isOn ? 0.3 : -1,
        };
        for (const param of [wheel.hue, wheel.amount]) {
          expect(isUsable(colorTone, param, values)).toBe(isOn);
          expect(wheelWith(colorTone, param)?.wheel).toBe(wheel);
        }
        expect(isThere(point, values)).toBe(isOn);
        expect(pointPlacedBy(colorTone, wheel.place!)?.param).toBe(
          wheel.amount,
        );
      }),
    );
  });
});

describe("toneStrip", () => {
  const defaults = paramValues(colorTone, {});
  const place = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);
  /** The wheels after some were added, moved and taken away. */
  const reached = fc
    .array(
      fc.record({
        doing: fc.constantFrom("add", "move", "remove"),
        pick: fc.nat(20),
        x: place,
      }),
      { maxLength: 20 },
    )
    .map((steps) =>
      steps.reduce<Readonly<Record<string, number>>>(
        (values, { doing, pick, x }) => {
          const strip = toneStrip(tones, values);
          const slot = strip.points[pick % strip.points.length]?.slot ?? -1;
          const changes = {
            add: () => strip.add(x)?.changes,
            move: () => strip.move(slot, { x, y: 0 }),
            remove: () => strip.remove(slot),
          }[doing]();
          return { ...values, ...changes };
        },
        defaults,
      ),
    );

  it("has the wheels that are there, in order, wherever they are", async () => {
    await fc.assert(
      fc.property(reached, (values) => {
        const { points } = toneStrip(tones, values);
        const there = tones.filter((point) => isThere(point, values));
        expect(points).toHaveLength(there.length);
        expect(points.map(({ x }) => x)).toEqual(
          there.map((point) => placeIn(point, values)).sort((a, b) => a - b),
        );
      }),
    );
  });

  it("adds one without color, and keeps what the others do", async () => {
    await fc.assert(
      fc.property(reached, place, (values, x) => {
        const added = toneStrip(tones, values).add(x);
        if (!added) return;
        const { param, place: at } = tones[added.slot]!;
        expect(isThere(tones[added.slot]!, values)).toBe(false);
        expect(added.changes).toMatchObject({ [param]: 0, [at]: x });
      }),
    );
  });

  it("puts the places back, and the colors of the first wheels stay", async () => {
    await fc.assert(
      fc.property(reached, (before) => {
        const values = { ...before, midtonesAmount: 0.5 };
        const { restored } = toneStrip(tones, values);
        const after = { ...values, ...restored };
        for (const point of tones) {
          expect(placeIn(point, after)).toBe(point.usual);
        }
        expect(after.midtonesAmount).toBe(0.5);
      }),
    );
  });
});
