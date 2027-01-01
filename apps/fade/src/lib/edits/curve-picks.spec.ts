import type {
  CurveControl,
  PointsControl,
  RenderPlugin,
  Rgb,
} from "@shikanime-studio/images";
import {
  curve,
  measureColor,
  mixer,
  paramValues,
  saturation,
} from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { anyGraph } from "../../testings/graph";
import {
  curveOf,
  graphAfter,
  graphBefore,
  guardsOf,
  meanColor,
  pickPoint,
  placeOnCurve,
  plotCurveOf,
} from "./curve-picks";
import { layersIn } from "./edit-graph";
import { Apart } from "./plot-points";

interface Known {
  readonly plugin: RenderPlugin;
  readonly control: CurveControl | PointsControl;
}

const all = [curve, mixer, saturation].flatMap(
  (plugin: RenderPlugin): Known[] =>
    (plugin.controls ?? []).flatMap((control) =>
      control.kind === "curve" || control.kind === "points"
        ? [{ plugin, control }]
        : [],
    ),
);
const known = fc.constantFrom(...all);
const part = fc.integer({ min: 0, max: 255 }).map((value) => value / 255);
const color: fc.Arbitrary<Rgb> = fc.tuple(part, part, part);
const share = fc.integer({ min: 0, max: 100 }).map((value) => value / 100);

const pickAt = ({ plugin, control }: Known, x: number) => {
  const values = paramValues(plugin, {});
  const curveWith = (now: typeof values) => plotCurveOf(plugin, control, now);
  const picked = pickPoint(curveWith, values, x, guardsOf(control));
  return {
    ...{ picked, before: curveWith(values) },
    after: curveWith({ ...values, ...picked?.changes }),
  };
};

describe("curveOf", () => {
  it("finds every curve by its own name", () => {
    for (const { plugin, control } of all) {
      const { label, group } = control;
      expect(curveOf(plugin, { module: plugin.id, label, group })).toBe(
        control,
      );
      expect(
        curveOf(plugin, { module: "other", label, group }),
      ).toBeUndefined();
    }
  });
});

describe("placeOnCurve", () => {
  it("is on the plot, but for the hue of a gray", async () => {
    await fc.assert(
      fc.property(known, color, ({ control }, picked) => {
        const x = placeOnCurve(control, picked);
        if (x === null) {
          expect(control).toMatchObject({ kind: "curve", axis: "hue" });
          expect(measureColor(picked).chroma).toBeLessThan(0.02);
          return;
        }
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(1);
      }),
    );
  });

  it("is where the gray is on every curve over levels", async () => {
    await fc.assert(
      fc.property(part, (level) => {
        for (const { control } of all.filter((one) => one.plugin === curve)) {
          expect(placeOnCurve(control, [level, level, level])).toBeCloseTo(
            level,
          );
        }
      }),
    );
  });
});

describe("meanColor", () => {
  it("is among the colors, and none for none", async () => {
    expect(meanColor([])).toBeNull();
    await fc.assert(
      fc.property(fc.array(color, { minLength: 1 }), (colors) => {
        const mean = meanColor(colors)!;
        for (const [i, value] of mean.entries()) {
          const parts = colors.map((one) => one[i]!);
          expect(value).toBeGreaterThanOrEqual(Math.min(...parts) - 1e-9);
          expect(value).toBeLessThanOrEqual(Math.max(...parts) + 1e-9);
        }
      }),
    );
  });
});

describe("pickPoint", () => {
  it("gives a point at the place, and changes nothing yet", async () => {
    await fc.assert(
      fc.property(known, share, share, (one, x, elsewhere) => {
        const { picked, before, after } = pickAt(one, x);
        const point = after.points.find(({ slot }) => slot === picked?.slot);
        const away = Math.abs(point!.x - x);
        const around =
          guardsOf(one.control) === "both" ? Math.min(away, 1 - away) : away;
        expect(around).toBeLessThanOrEqual(Apart + 0.006);
        expect(after.at(elsewhere)).toBeCloseTo(before.at(elsewhere), 1);
      }),
    );
  });

  it("keeps what is done to it from what is beyond its guards", async () => {
    const hues = all.filter(
      ({ control }) => control.kind === "curve" && control.axis === "hue",
    );
    await fc.assert(
      fc.property(fc.constantFrom(...hues), share, share, (one, x, far) => {
        const { picked, before, after } = pickAt(one, x);
        const isNew = !before.points.some(({ slot }) => slot === picked!.slot);
        fc.pre(isNew && Math.abs(far - x) > 0.075);
        fc.pre(Math.abs(far - x) < 0.925);
        const values = {
          ...paramValues(one.plugin, {}),
          ...picked!.changes,
          ...after.move(picked!.slot, { x, y: 1 }),
        };
        const pulled = plotCurveOf(one.plugin, one.control, values);
        expect(pulled.at(x)).toBeGreaterThan(0.9);
        expect(pulled.at(far)).toBeCloseTo(before.at(far), 1);
      }),
    );
  });
});

describe("graphBefore", () => {
  it("ends right after the step, which keeps only what comes first", async () => {
    await fc.assert(
      fc.property(anyGraph, fc.nat(), (graph, index) => {
        const layers = layersIn(graph);
        fc.pre(layers.length > 0);
        const at = index % layers.length;
        const { id, modules } = layers[at]!;
        for (const isEarlier of [true, false]) {
          const cut = graphBefore(graph, id, () => isEarlier);
          expect(cut.place).toBe(at + 1);
          const after = layersIn(cut.graph);
          expect(after).toHaveLength(layers.length + 1);
          expect(after[at]!.modules).toEqual(isEarlier ? modules : {});
          expect(after[at]).toMatchObject({
            mask: { kind: "all" },
            opacity: 1,
          });
          expect(after.filter((_, i) => i !== at && i !== at + 1)).toEqual(
            layers.filter((_, i) => i !== at),
          );
        }
      }),
    );
  });

  it("asks what a new step after it is given, with all it does", async () => {
    await fc.assert(
      fc.property(anyGraph, fc.nat(), (graph, index) => {
        const layers = layersIn(graph);
        fc.pre(layers.length > 0);
        const at = index % layers.length;
        const asked = graphAfter(graph, layers[at]!.id);
        expect(asked.place).toBe(at + 1);
        expect(layersIn(asked.graph).filter((_, i) => i !== at + 1)).toEqual(
          layers,
        );
      }),
    );
  });

  it("has no place for a step that is gone", async () => {
    await fc.assert(
      fc.property(anyGraph, (graph) => {
        expect(graphBefore(graph, "gone", () => true)).toEqual({
          ...{ graph, place: -1 },
        });
      }),
    );
  });
});
