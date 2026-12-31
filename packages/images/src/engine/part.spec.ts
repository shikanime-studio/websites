import type { Graph } from "./graph/graph";
import type { Overlay } from "./graph/overlay";
import type { Area } from "./part";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import {
  clampArea,
  growArea,
  inSteps,
  partOf,
  reachOf,
  scaleSize,
} from "./part";
import { framingOf, placeIn, toShaderFraming } from "./passes/framing";
import { builtinPlugins } from "./plugins";

const side = fc.integer({ min: 1, max: 5000 });
const sizes = fc.record({ width: side, height: side });
const number = fc.double({ min: -6000, max: 6000, noNaN: true });
const length = fc.double({ min: 0, max: 6000, noNaN: true });
const areas: fc.Arbitrary<Area> = fc.record({
  left: number,
  top: number,
  width: length,
  height: length,
});
const reaches = fc.record({
  width: fc.oneof(fc.nat(500), fc.constant(Infinity)),
  height: fc.oneof(fc.nat(500), fc.constant(Infinity)),
});

const holds = (outer: Area, inner: Area) =>
  outer.left <= inner.left &&
  outer.top <= inner.top &&
  outer.left + outer.width >= inner.left + inner.width &&
  outer.top + outer.height >= inner.top + inner.height;
const all = (whole: { width: number; height: number }): Area => ({
  ...{ left: 0, top: 0 },
  ...whole,
});

describe("inSteps", () => {
  it("looks as far as asked, and little further", async () => {
    await fc.assert(
      fc.property(reaches, (reach) => {
        const further = inSteps(reach);
        for (const axis of ["width", "height"] as const) {
          expect(further[axis]).toBeGreaterThanOrEqual(reach[axis]);
          if (reach[axis] === Infinity) continue;
          expect(further[axis] - reach[axis]).toBeLessThan(64);
          if (reach[axis] === 0) expect(further[axis]).toBe(0);
        }
        expect(inSteps(further)).toEqual(further);
      }),
    );
  });
});

describe("clampArea", () => {
  it("answers with whole pixels of the drawing, at least one", async () => {
    await fc.assert(
      fc.property(areas, sizes, (area, whole) => {
        const inside = clampArea(area, whole);
        expect(Object.values(inside).every(Number.isInteger)).toBe(true);
        expect(Math.min(inside.width, inside.height)).toBeGreaterThan(0);
        expect(holds(all(whole), inside)).toBe(true);
        expect(clampArea(inside, whole)).toEqual(inside);
      }),
    );
  });

  it("covers everything that was asked for and is there", async () => {
    await fc.assert(
      fc.property(areas, sizes, (area, whole) => {
        const right = Math.min(area.left + area.width, whole.width);
        const bottom = Math.min(area.top + area.height, whole.height);
        const left = Math.max(area.left, 0);
        const top = Math.max(area.top, 0);
        fc.pre(right > left && bottom > top);
        const asked = { left, top, width: right - left, height: bottom - top };
        const { width, height, ...at } = clampArea(area, whole);
        // Give or take what adding fractions loses.
        const covers = { ...at, width: width + 1e-6, height: height + 1e-6 };
        expect(holds(covers, asked)).toBe(true);
      }),
    );
  });
});

describe("growArea", () => {
  it("adds what is asked on each side, up to the edges", async () => {
    await fc.assert(
      fc.property(areas, reaches, sizes, (area, reach, whole) => {
        const inside = clampArea(area, whole);
        const grown = growArea(inside, reach, whole);
        expect(grown.left).toBe(Math.max(0, inside.left - reach.width));
        expect(grown.top).toBe(Math.max(0, inside.top - reach.height));
        expect(grown.left + grown.width).toBe(
          Math.min(whole.width, inside.left + inside.width + reach.width),
        );
        expect(grown.top + grown.height).toBe(
          Math.min(whole.height, inside.top + inside.height + reach.height),
        );
      }),
    );
  });
});

describe("scaleSize", () => {
  it("has at least a pixel, and is the photo itself at full size", async () => {
    const scale = fc.double({ min: 0, max: 1, noNaN: true });
    await fc.assert(
      fc.property(sizes, scale, (size, by) => {
        const { width, height } = scaleSize(size, by);
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(1);
        expect(scaleSize(size, 1)).toEqual(size);
      }),
    );
  });
});

describe("partOf", () => {
  it("shows each pixel from the same place as the whole frame does", async () => {
    const cut = fc.double({ min: 0, max: 0.4, noNaN: true });
    const crops = fc.record({
      ...{ left: cut, top: cut, right: cut, bottom: cut },
      angle: fc.double({ min: -45, max: 45, noNaN: true }),
      turns: fc.nat(3),
      mirrored: fc.nat(1),
    });
    const fraction = fc.double({ min: 0, max: 1, noNaN: true });
    const bends = fc.double({ min: -1, max: 1, noNaN: true });
    await fc.assert(
      fc.property(
        ...[sizes, crops, bends, areas, fraction, fraction],
        (photo, crop, distortion, asked, across, down) => {
          const frame = framingOf(
            [
              {
                modules: { crop, lens: { distortion } },
                mask: { kind: "all" },
                opacity: 1,
              },
            ],
            builtinPlugins,
            photo,
          );
          const whole = scaleSize(frame.size, 1);
          const area = clampArea(asked, whole);
          const inFrame = d.vec2f(
            (area.left + across * area.width) / whole.width,
            (area.top + down * area.height) / whole.height,
          );
          const full = toShaderFraming(frame, photo, whole.width);
          const part = toShaderFraming(
            partOf(frame, area, whole),
            photo,
            area.width,
            {
              left: area.left / whole.width,
              top: area.top / whole.height,
              width: area.width / whole.width,
              height: area.height / whole.height,
            },
          );
          const expected = placeIn(full, inFrame);
          const place = placeIn(part, d.vec2f(across, down));
          for (const key of ["uv", "inFrame"] as const) {
            expect(place[key].x).toBeCloseTo(expected[key].x, 4);
            expect(place[key].y).toBeCloseTo(expected[key].y, 4);
          }
          expect(place.size.x / expected.size.x).toBeCloseTo(1, 4);
        },
      ),
    );
  });
});

describe("reachOf", () => {
  const drawn = { photo: { width: 1920, height: 1280 }, scale: 1 };
  const overlay = (modules: Overlay["modules"], opacity = 1): Overlay => ({
    ...{ modules, opacity },
    mask: { kind: "all" },
  });

  it("adds up over the passes that are drawn, in any order", async () => {
    const looks = fc.constantFrom<Overlay["modules"]>(
      { light: { exposure: 1 } },
      { sharpen: { amount: 1 } },
      { noise: { color: 1 } },
      { presence: { clarity: 1 }, sharpen: { amount: 1 } },
      { pixelSort: { length: 1 } },
      { pixelSort: { length: 1, vertical: 1 } },
    );
    const stacks = fc.array(fc.tuple(looks, fc.constantFrom(0, 1)));
    const reach = (stack: readonly (readonly [Overlay["modules"], number])[]) =>
      reachOf(
        stack.map(([modules, opacity]) => overlay(modules, opacity)),
        builtinPlugins,
        drawn,
      );
    await fc.assert(
      fc.property(stacks, stacks, (below, above) => {
        const [a, b] = [reach(below), reach(above)];
        const together = {
          width: a.width + b.width,
          height: a.height + b.height,
        };
        expect(reach([...below, ...above])).toEqual(together);
        expect(reach([...above, ...below])).toEqual(together);
      }),
    );
    expect(reach([[{ light: { exposure: 1 } }, 1]])).toEqual({
      width: 0,
      height: 0,
    });
    expect(reach([[{ pixelSort: { length: 1 } }, 1]])).toEqual({
      width: Infinity,
      height: 0,
    });
  });

  it("is as far as the branch that looks furthest", () => {
    const at = (graph: Graph) => reachOf(graph, builtinPlugins, drawn);
    const near = overlay({ sharpen: { amount: 1 } });
    const far = overlay({ presence: { clarity: 1 } });
    const split = (...branches: Graph[]) =>
      ({ branches, blend: "add", opacity: 1 }) as const;
    expect(at([near]).width).toBeLessThan(at([far]).width);
    expect(at([split([near], [far], [])])).toEqual(at([far]));
    expect(at([split([near, near], []), far])).toEqual(at([near, near, far]));
  });

  it("is everything for a pass that does not say", () => {
    const plugins = builtinPlugins.map((plugin) => ({
      ...plugin,
      reach: undefined,
    })) as unknown as typeof builtinPlugins;
    expect(
      reachOf([overlay({ sharpen: { amount: 1 } })], plugins, drawn),
    ).toEqual({ width: Infinity, height: Infinity });
  });
});
