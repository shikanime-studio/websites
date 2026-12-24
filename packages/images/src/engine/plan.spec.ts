import type { Overlay } from "./overlay";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fitSize, planSteps } from "./plan";
import { builtinPlugins } from "./plugins";

const value = fc.constantFrom(0, 0.5);
const overlay: fc.Arbitrary<Overlay> = fc.record({
  modules: fc.record(
    {
      crop: fc.record({ left: value }),
      light: fc.record({ exposure: value }),
      color: fc.record({ saturation: value }),
      pixelSort: fc.record({ length: value }),
      fromAnotherBuild: fc.record({ strength: value }),
    },
    { requiredKeys: [] },
  ),
  opacity: value,
  mask: fc.constant({ kind: "all" }),
});

const uses = ({ modules }: Overlay, id: string) =>
  Object.values(modules[id] ?? {}).some((v) => v !== 0);
const isDrawn = (o: Overlay) =>
  o.opacity > 0 && ["light", "color", "pixelSort"].some((id) => uses(o, id));

describe("planSteps", () => {
  it("draws every overlay that changes something once, bottom first", async () => {
    await fc.assert(
      fc.property(fc.array(overlay), (overlays) => {
        const drawn = planSteps(overlays, builtinPlugins).flatMap((step) =>
          step.kind === "passes"
            ? [step.index]
            : Array.from({ length: step.to - step.from }, (_, i) => step.from + i),
        );
        const expected = overlays.flatMap((o, i) => (isDrawn(o) ? [i] : []));
        expect(drawn).toEqual(expected);
      }),
    );
  });

  it("draws neighbours together, except one that needs the whole image", async () => {
    await fc.assert(
      fc.property(fc.array(overlay), (overlays) => {
        const steps = planSteps(overlays, builtinPlugins);
        steps.forEach((step, i) => {
          if (step.kind === "passes") {
            expect(uses(overlays[step.index]!, "pixelSort")).toBe(true);
            expect(step.plugins.map(({ id }) => id)).toEqual(["pixelSort"]);
            return;
          }
          const range = overlays.slice(step.from, step.to);
          expect(range.some((o) => uses(o, "pixelSort"))).toBe(false);
          const next = steps[i + 1];
          if (next?.kind === "color") expect(next.from).toBeGreaterThan(step.to);
        });
      }),
    );
  });
});

describe("fitSize", () => {
  const side = fc.integer({ min: 1, max: 20000 });

  it("fits, is never larger than the photo, and keeps its shape", async () => {
    await fc.assert(
      fc.property(side, side, side, (width, height, longEdge) => {
        const fitted = fitSize(width, height, longEdge);
        const long = Math.max(fitted.width, fitted.height);
        expect(long).toBe(Math.min(longEdge, Math.max(width, height)));
        const scale = long / Math.max(width, height);
        // To the nearest pixel, and at least one.
        for (const [now, before] of [
          [fitted.width, width],
          [fitted.height, height],
        ] as const) {
          expect(Number.isInteger(now)).toBe(true);
          expect(Math.abs(now - Math.max(1, before * scale))).toBeLessThanOrEqual(
            0.5 + 1e-9,
          );
        }
      }),
    );
  });
});
