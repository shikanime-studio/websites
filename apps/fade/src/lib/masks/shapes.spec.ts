import type { Point } from "../photos/zoom";
import type { LinearMask, RadialMask } from "./shapes";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  alongLine,
  aroundRadial,
  gripsOf,
  linesOf,
  placeOnLinear,
  placeOnRadial,
  PositionLimits,
  pullLinear,
  pullRadial,
  RadialEnds,
  StretchLimits,
} from "./shapes";

const between = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const fraction = between(0, 1);
const place: fc.Arbitrary<Point> = fc.record({ x: fraction, y: fraction });
const aspect = between(0.4, 2.5);
const angle = between(-179, 179);
const inverted = fc.boolean();
const radial: fc.Arbitrary<RadialMask> = fc.record(
  {
    kind: fc.constant("radial" as const),
    ...{ x: fraction, y: fraction, inverted, angle },
    size: between(0.1, 0.8),
    stretch: between(0.5, 2),
    softness: fraction,
  },
  { requiredKeys: ["kind", "x", "y", "size", "softness", "inverted"] },
);
const linear: fc.Arbitrary<LinearMask> = fc.record({
  kind: fc.constant("linear" as const),
  ...{ angle, position: fraction, softness: fraction, inverted },
});
const radialPart = fc.constantFrom(
  ...(["center", "left", "right", "top", "bottom"] as const),
  ...(["edge", "fade", "turn"] as const),
);
const linearPart = fc.constantFrom(
  ...(["line", "start", "end", "turn"] as const),
);

/** What is stored is rounded, and lengths add that up. */
const expectNear = (a: Point, b: Point) => {
  expect(a.x).toBeCloseTo(b.x, 3);
  expect(a.y).toBeCloseTo(b.y, 3);
};
const turnOf = (a: number, b: number) =>
  Math.abs(((((a - b) % 360) + 540) % 360) - 180);

const end = fc.constantFrom(...(["left", "right", "top", "bottom"] as const));

describe("pullRadial", () => {
  it("takes the center along with the pointer, and keeps it on the photo", async () => {
    await fc.assert(
      fc.property(radial, place, place, aspect, (mask, from, to, aspect) => {
        const pulled = pullRadial(mask, "center", { from, to, aspect });
        const kept = (value: number) => Math.min(1, Math.max(0, value));
        expectNear(pulled, {
          x: kept(mask.x + to.x - from.x),
          y: kept(mask.y + to.y - from.y),
        });
        expect({ ...pulled, x: mask.x, y: mask.y }).toEqual(mask);
      }),
    );
  });

  it("takes an end where the pointer is, and leaves the other direction", async () => {
    await fc.assert(
      fc.property(
        radial,
        end,
        aspect,
        between(0.7, 1.25),
        (mask, part, aspect, by) => {
          const at = RadialEnds[part];
          const from = placeOnRadial(mask, at, aspect);
          const to = placeOnRadial(
            mask,
            { x: at.x * by, y: at.y * by },
            aspect,
          );
          const pulled = pullRadial(mask, part, { from, to, aspect });
          expectNear(placeOnRadial(pulled, at, aspect), to);
          const other = { x: at.y, y: at.x };
          expectNear(
            placeOnRadial(pulled, other, aspect),
            placeOnRadial(mask, other, aspect),
          );
        },
      ),
    );
  });

  it("grows by its edge and keeps its proportions", async () => {
    await fc.assert(
      fc.property(
        radial,
        angle,
        aspect,
        between(0.5, 1.2),
        (mask, turn, aspect, by) => {
          const on = { x: Math.cos(turn), y: Math.sin(turn) };
          const from = placeOnRadial(mask, on, aspect);
          const out = { x: on.x * by, y: on.y * by };
          const to = placeOnRadial(mask, out, aspect);
          const pulled = pullRadial(mask, "edge", { from, to, aspect });
          expectNear(placeOnRadial(pulled, on, aspect), to);
          expect({ ...pulled, size: mask.size }).toEqual(mask);
        },
      ),
    );
  });

  it("starts to fade where its inner line is taken", async () => {
    await fc.assert(
      fc.property(
        radial,
        angle,
        aspect,
        fraction,
        (mask, turn, aspect, softness) => {
          const on = (out: number) =>
            placeOnRadial(
              mask,
              { x: Math.cos(turn) * out, y: Math.sin(turn) * out },
              aspect,
            );
          const [from, to] = [on(1 - mask.softness), on(1 - softness)];
          const pulled = pullRadial(mask, "fade", { from, to, aspect });
          expect(pulled.softness).toBeCloseTo(softness, 4);
        },
      ),
    );
  });

  it("turns by as much as the pointer goes around it", async () => {
    await fc.assert(
      fc.property(radial, angle, angle, aspect, (mask, start, by, aspect) => {
        const at = (degrees: number) => ({
          x: mask.x + (Math.cos((degrees * Math.PI) / 180) * 0.3) / aspect,
          y: mask.y + Math.sin((degrees * Math.PI) / 180) * 0.3,
        });
        const pull = { from: at(start), to: at(start + by), aspect };
        const pulled = pullRadial(mask, "turn", pull);
        expect(turnOf(pulled.angle!, (mask.angle ?? 0) + by)).toBeLessThan(
          1e-3,
        );
        expect(Math.abs(pulled.angle!)).toBeLessThanOrEqual(180);
      }),
    );
  });

  it("stays a mask that can be stored, wherever the pointer goes", async () => {
    const anywhere = fc.record({ x: between(-3, 4), y: between(-3, 4) });
    await fc.assert(
      fc.property(
        radial,
        radialPart,
        anywhere,
        anywhere,
        aspect,
        (mask, part, from, to, aspect) => {
          const pulled = pullRadial(mask, part, { from, to, aspect });
          const { x, y, size, softness, stretch = 1 } = pulled;
          for (const share of [x, y, softness]) {
            expect(share).toBeGreaterThanOrEqual(0);
            expect(share).toBeLessThanOrEqual(1);
          }
          expect(size).toBeGreaterThan(0);
          expect(size).toBeLessThanOrEqual(1);
          expect(stretch).toBeGreaterThanOrEqual(StretchLimits.min);
          expect(stretch).toBeLessThanOrEqual(StretchLimits.max);
        },
      ),
    );
  });
});

describe("pullLinear", () => {
  const Middle = { x: 0.5, y: 0.5 };

  it("takes each of its lines along with the pointer", async () => {
    const line = fc.constantFrom(...(["start", "line", "end"] as const));
    await fc.assert(
      fc.property(
        linear,
        line,
        fraction,
        fraction,
        fraction,
        (mask, part, a, b, wanted) => {
          const from = placeOnLinear(linesOf(mask)[part], a - 0.5);
          const changed =
            part === "line"
              ? { ...mask, position: wanted }
              : { ...mask, softness: wanted };
          const to = placeOnLinear(linesOf(changed)[part], b - 0.5);
          const pulled = pullLinear(
            mask,
            part,
            { from, to, aspect: 1 },
            Middle,
          );
          expect(pulled.position).toBeCloseTo(changed.position, 4);
          expect(pulled.softness).toBeCloseTo(changed.softness, 4);
          expect(pulled.angle).toBe(mask.angle);
        },
      ),
    );
  });

  it("turns around the place that is held, with the line under the pointer", async () => {
    await fc.assert(
      fc.property(linear, between(-0.3, 0.3), angle, (mask, held, by) => {
        const pivot = placeOnLinear(mask, held);
        const from = placeOnLinear(mask, held + 0.2);
        const radians = ((mask.angle + by) * Math.PI) / 180;
        const to = {
          x: pivot.x + Math.cos(radians) * 0.3,
          y: pivot.y + Math.sin(radians) * 0.3,
        };
        const pull = { from, to, aspect: 1 };
        const pulled = pullLinear(mask, "turn", pull, pivot);
        const { min, max } = PositionLimits;
        fc.pre(pulled.position > min && pulled.position < max);
        expect(turnOf(pulled.angle, mask.angle + by)).toBeLessThan(1e-3);
        // Pulling the line from one to the other of its places moves nothing.
        const between = { from: pivot, to, aspect: 1 };
        const same = pullLinear(pulled, "line", between, pivot);
        expect(same.position).toBeCloseTo(pulled.position, 3);
      }),
    );
  });

  it("stays within its limits, wherever the pointer goes", async () => {
    const anywhere = fc.record({ x: between(-3, 4), y: between(-3, 4) });
    await fc.assert(
      fc.property(
        linear,
        linearPart,
        anywhere,
        anywhere,
        place,
        (mask, part, from, to, pivot) => {
          const pull = { from, to, aspect: 1 };
          const pulled = pullLinear(mask, part, pull, pivot);
          expect(pulled.softness).toBeGreaterThanOrEqual(0);
          expect(pulled.softness).toBeLessThanOrEqual(1);
          expect(pulled.position).toBeGreaterThanOrEqual(PositionLimits.min);
          expect(pulled.position).toBeLessThanOrEqual(PositionLimits.max);
          expect(Math.abs(pulled.angle)).toBeLessThanOrEqual(180);
        },
      ),
    );
  });
});

describe("what is drawn", () => {
  it("goes around a radial mask, and back to where it began", async () => {
    await fc.assert(
      fc.property(radial, fraction, aspect, (mask, out, aspect) => {
        const places = aroundRadial(mask, out, aspect);
        expectNear(places[0]!, places.at(-1)!);
        const middle = (of: (at: Point) => number) =>
          (Math.min(...places.map(of)) + Math.max(...places.map(of))) / 2;
        expect(middle(({ x }) => x)).toBeCloseTo(mask.x, 1);
        expect(middle(({ y }) => y)).toBeCloseTo(mask.y, 1);
      }),
    );
  });

  it("holds a line within the photo, wherever some of it is there", async () => {
    await fc.assert(
      fc.property(place, angle, (through, angle) => {
        // A line through a place of the photo shows at least there.
        const start: LinearMask = {
          ...{ kind: "linear", softness: 0, inverted: false },
          ...{ angle, position: 0.5 },
        };
        const pull = { from: { x: 0.5, y: 0.5 }, to: through, aspect: 1 };
        const line = pullLinear(start, "line", pull, through);
        const { min, max } = PositionLimits;
        fc.pre(line.position > min && line.position < max);
        const places = alongLine(line);
        const { middle, ends } = gripsOf(places);
        // The line can cross a corner between two of the places.
        for (const at of [middle, ...ends].map((i) => places[i]!)) {
          for (const share of [at.x, at.y]) {
            expect(share).toBeGreaterThan(-0.02);
            expect(share).toBeLessThan(1.02);
          }
        }
      }),
    );
  });
});
