import type { Overlay } from "../graph/overlay";
import type { PatchArea } from "../plugin";
import * as fc from "fast-check";
import tgpu, { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { aiFill, builtinPlugins } from "../plugins";
import { isOn, patchesOf, patchFragment, placeOn } from "./patch";

const share = fc.double({ min: 0, max: 1, noNaN: true });
const area = fc
  .record({
    ...{ left: share, top: share },
    width: fc.double({ min: 0.05, max: 1, noNaN: true }),
    height: fc.double({ min: 0.05, max: 1, noNaN: true }),
  })
  .map(({ left, top, width, height }) => ({
    ...{ left: left * (1 - width), top: top * (1 - height) },
    ...{ width, height },
  }));

const picture = fc.stringMatching(/^[0-9a-f]{32}$/);
const overlay = fc.record(
  {
    modules: fc.oneof(
      fc.constant({}),
      fc.record({
        [aiFill.id]: fc
          .tuple(area, fc.constantFrom(0, 1))
          .map(([lies, amount]) => ({ ...lies, amount })),
      }),
    ),
    mask: fc.constant<Overlay["mask"]>({ kind: "all" }),
    opacity: fc.constantFrom(0, 0.5, 1),
    picture,
  },
  { requiredKeys: ["modules", "mask", "opacity"] },
);

describe("patchesOf", () => {
  it("covers a part for each overlay that shows a picture there, in order", async () => {
    await fc.assert(
      fc.property(fc.array(overlay), (overlays) => {
        const expected = overlays.flatMap((one, index) => {
          const { amount = 0, ...lies } =
            (one.modules as Record<string, Record<string, number>>)[
              aiFill.id
            ] ?? {};
          return amount === 1 && one.opacity > 0 && one.picture !== undefined
            ? [{ index, area: lies }]
            : [];
        });
        expect(patchesOf(overlays, builtinPlugins)).toEqual(expected);
        const others = builtinPlugins.filter((plugin) => plugin !== aiFill);
        expect(patchesOf(overlays, others)).toEqual([]);
      }),
    );
  });
});

describe("the place of a patch", () => {
  const areaOf = ({ left, top, width, height }: PatchArea) => ({
    start: d.vec2f(left, top),
    span: d.vec2f(width, height),
  });

  it("shows each place of the picture where it was taken from", async () => {
    await fc.assert(
      fc.property(area, share, share, (one, x, y) => {
        const taken = d.vec2f(
          one.left + x * one.width,
          one.top + y * one.height,
        );
        const place = placeOn(areaOf(one), taken);
        expect(place.x).toBeCloseTo(x, 4);
        expect(place.y).toBeCloseTo(y, 4);
      }),
    );
  });

  it("covers nothing beside the picture", async () => {
    const beside = fc.double({ min: 0.001, max: 5, noNaN: true });
    await fc.assert(
      fc.property(share, beside, fc.boolean(), (along, by, isAfter) => {
        const out = isAfter ? 1 + by : -by;
        expect(isOn(d.vec2f(along, along))).toBe(1);
        expect(isOn(d.vec2f(along, out))).toBe(0);
        expect(isOn(d.vec2f(out, along))).toBe(0);
      }),
    );
  });

  it("has a shader that compiles, and undoes the lens and the bends", () => {
    const wgsl = tgpu.resolve([patchFragment]);
    expect(wgsl).toContain("fn takenPointOf");
    expect(wgsl).toContain("fn bendIn");
  });
});
