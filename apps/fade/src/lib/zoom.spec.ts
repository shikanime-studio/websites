import type { Stage, Zoom, ZoomAction } from "./zoom";
import { clampArea, scaleSize } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fitScale, LargestScale, placeOf, reduceZoom, viewOf } from "./zoom";

const side = fc.integer({ min: 50, max: 9000 });
const room = fc.integer({ min: 100, max: 4000 });
const stages: fc.Arbitrary<Stage> = fc.record({
  size: fc.record({ width: side, height: side }),
  viewport: fc.record({ width: room, height: room }),
  ratio: fc.constantFrom(1, 1.5, 2, 3),
});
const fraction = fc.double({ min: 0, max: 1, noNaN: true });
const distance = fc.double({ min: -3000, max: 3000, noNaN: true });
const actions: fc.Arbitrary<ZoomAction> = fc.oneof(
  fc.constantFrom<ZoomAction>(
    { _tag: "in" },
    { _tag: "out" },
    { _tag: "toggle" },
  ),
  fc.record({ _tag: fc.constant("pan" as const), x: distance, y: distance }),
  fc.record({
    _tag: fc.constant("by" as const),
    factor: fc.double({ min: 0.2, max: 5, noNaN: true }),
    at: fc.record({ x: fraction, y: fraction }).map(({ x, y }) => ({
      x: x * 100,
      y: y * 100,
    })),
  }),
);
const run = (stage: Stage, list: readonly ZoomAction[]) =>
  list.reduce<Zoom | null>((zoom, one) => reduceZoom(zoom, one, stage), null);
/** A stage, zoomed in after any actions. */
const zoomed = fc
  .tuple(stages, fc.array(actions, { maxLength: 6 }))
  .map(([stage, list]) => {
    const zoom = run(stage, list) ?? reduceZoom(null, { _tag: "in" }, stage);
    return { stage, zoom };
  })
  .filter((it): it is { stage: Stage; zoom: Zoom } => it.zoom !== null);

describe("reduceZoom", () => {
  it("never leaves space beside a photo that could fill it", async () => {
    await fc.assert(
      fc.property(zoomed, ({ stage, zoom }) => {
        expect(zoom.scale).toBeGreaterThan(fitScale(stage));
        expect(zoom.scale).toBeLessThanOrEqual(LargestScale);
        const { left, top, width, height } = placeOf(zoom, stage);
        for (const [start, length, space] of [
          [left, width, stage.viewport.width],
          [top, height, stage.viewport.height],
        ] as const) {
          const end = space - start - length;
          if (length > space) {
            expect(start).toBeLessThanOrEqual(1);
            expect(end).toBeLessThanOrEqual(1);
          } else {
            expect(Math.abs(start - end)).toBeLessThanOrEqual(1);
          }
        }
      }),
    );
  });

  it("keeps what is under the pointer there, away from the edges", async () => {
    const factor = fc.double({ min: 1, max: 3, noNaN: true });
    await fc.assert(
      fc.property(zoomed, factor, fraction, fraction, (it, by, x, y) => {
        const { stage, zoom } = it;
        const { viewport, size } = stage;
        const at = { x: x * viewport.width, y: y * viewport.height };
        const next = reduceZoom(zoom, { _tag: "by", factor: by, at }, stage)!;
        const under = ({ scale, x: middle }: Zoom) =>
          middle + (at.x - viewport.width / 2) / scale / size.width;
        // Where the photo is narrower than the space it stays in the middle.
        fc.pre(size.width * zoom.scale > viewport.width);
        expect(under(next)).toBeCloseTo(under(zoom), 6);
      }),
    );
  });

  it("goes back by the same way: steps, moves and the toggle", async () => {
    await fc.assert(
      fc.property(zoomed, distance, ({ stage, zoom }, by) => {
        const closer = reduceZoom(zoom, { _tag: "in" }, stage)!;
        expect(closer.scale).toBeGreaterThanOrEqual(zoom.scale);
        const further = reduceZoom(zoom, { _tag: "out" }, stage);
        expect(further?.scale ?? 0).toBeLessThan(zoom.scale);
        expect(reduceZoom(zoom, { _tag: "toggle" }, stage)).toBeNull();

        const moved = reduceZoom(zoom, { _tag: "pan", x: by, y: 0 }, stage)!;
        const went = (zoom.x - moved.x) * stage.size.width * zoom.scale;
        const back = reduceZoom(moved, { _tag: "pan", x: -went, y: 0 }, stage)!;
        expect(back.x).toBeCloseTo(zoom.x, 6);
        expect(Math.abs(went)).toBeLessThanOrEqual(Math.abs(by) + 1e-6);
      }),
    );
  });

  it("shows a photo that does not fit at full size first", async () => {
    await fc.assert(
      fc.property(stages, (stage) => {
        fc.pre(fitScale(stage) < 1);
        const zoom = reduceZoom(null, { _tag: "toggle" }, stage)!;
        expect(zoom.scale).toBe(1);
        const { width, height } = placeOf(zoom, stage);
        expect({ width, height }).toEqual(stage.size);
      }),
    );
  });
});

describe("viewOf", () => {
  it("covers all of the photo that is in the viewport", async () => {
    await fc.assert(
      fc.property(zoomed, ({ stage, zoom }) => {
        const { viewport } = stage;
        const place = placeOf(zoom, stage);
        const view = viewOf(place, zoom.scale, viewport);
        expect(view.scale).toBeLessThanOrEqual(1);
        const whole = scaleSize(stage.size, view.scale);
        const area = clampArea(view, whole);
        // Back on screen, give or take a pixel of the drawing.
        const pixel = place.width / whole.width;
        const left = place.left + area.left * pixel;
        const right = left + area.width * pixel;
        const visible = [
          Math.max(0, place.left),
          Math.min(viewport.width, place.left + place.width),
        ] as const;
        const slack = pixel + 1;
        expect(left).toBeLessThanOrEqual(visible[0] + slack);
        expect(right).toBeGreaterThanOrEqual(visible[1] - slack);
        // And not much more than that.
        expect(area.width).toBeLessThanOrEqual(view.width + 2);
      }),
    );
  });
});
