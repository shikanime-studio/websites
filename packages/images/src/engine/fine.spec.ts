import type { FineOptions } from "./fine";
import type { Graph } from "./graph/graph";
import type { ModuleSettings } from "./module-settings";
import type { LoadedPhoto } from "./render-engine";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { finePlanOf } from "./fine";
import { planOf } from "./planner";
import { builtinPlugins } from "./plugins";

const graphOf = (modules: ModuleSettings): Graph => [
  { modules, mask: { kind: "all" }, opacity: 1 },
];

const sorting = (vertical: number) =>
  graphOf({ pixelSort: { length: 0.3, vertical } });
const byPixels = fc.constantFrom(
  ...[sorting(0), sorting(1), graphOf({ sharpen: { amount: 1 } })],
  [...sorting(0), ...sorting(1)],
);
const alike = fc.constantFrom(
  ...[[], graphOf({ light: { exposure: 1 } })],
  ...[graphOf({ presence: { clarity: 1 } }), graphOf({ pixelSort: {} })],
);

const side = fc.integer({ min: 300, max: 7000 });
const photos = fc.record({ width: side, height: side }).map(
  (size) =>
    // No test draws it, so that nothing looks at its pixels.
    ({ ...size, quarterTurns: 0 }) as unknown as LoadedPhoto,
);
const largestSide = 8192;
const bandPixels = 2 ** 20;
const limits: FineOptions = {
  finest: 16_384,
  maskOf: undefined,
  bandPixels,
  largestSide,
};

const planned = (
  photo: LoadedPhoto,
  graph: Graph,
  longEdge: number,
  options = limits,
) => {
  const chosen = { graph, plugins: builtinPlugins };
  const plan = planOf(photo, chosen, { longEdge }, largestSide);
  return { plan, fine: finePlanOf(photo, chosen, plan, options) };
};

describe("finePlanOf", () => {
  it("draws what goes by pixels as large as the photo, in all of its bands", async () => {
    const edges = fc.integer({ min: 20, max: 250 });
    await fc.assert(
      fc.property(photos, byPixels, edges, (photo, graph, longEdge) => {
        const { plan, fine } = planned(photo, graph, longEdge);
        expect(fine!.area).toEqual(plan.area);
        for (const band of fine!.bands) {
          expect(band.plan.subject.placement.scale).toBe(1);
        }
        const filled = fine!.bands.map(
          ({ shown }) => shown.width * shown.height,
        );
        const all = plan.area.width * plan.area.height;
        expect(filled.reduce((sum, one) => sum + one, 0)).toBe(all);
      }),
    );
  });

  it("has in each band all that the pixels of it are made of", async () => {
    const edges = fc.integer({ min: 20, max: 250 });
    await fc.assert(
      fc.property(photos, byPixels, edges, (photo, graph, longEdge) => {
        const { ratio, bands } = planned(photo, graph, longEdge).fine!;
        for (const { shown, plan } of bands) {
          const { area } = plan.subject.placement;
          const whole = { width: photo.width, height: photo.height };
          for (const [at, axis] of [
            ["left", "width"],
            ["top", "height"],
          ] as const) {
            const end = (shown[at] + shown[axis]) * ratio[axis];
            expect(area[at]).toBeLessThanOrEqual(shown[at] * ratio[axis]);
            expect(area[at] + area[axis]).toBeGreaterThanOrEqual(
              Math.min(whole[axis], end - 1e-6),
            );
          }
        }
      }),
    );
  });

  it("leaves alone what looks alike, masks, and a photo at its own size", async () => {
    await fc.assert(
      fc.property(photos, alike, byPixels, (photo, same, graph) => {
        expect(planned(photo, same, 100).fine).toBeNull();
        expect(planned(photo, graph, 9999).fine).toBeNull();
        const ofMask = { ...limits, maskOf: 0 };
        expect(planned(photo, graph, 100, ofMask).fine).toBeNull();
      }),
    );
  });
});
