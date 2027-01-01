import type { FramedPhoto } from "./framing";
import type { LensModel } from "./lens";
import * as fc from "fast-check";
import { d } from "typegpu";
import { describe, expect, it } from "vitest";
import { builtinPlugins } from "../plugins";
import {
  bend,
  bendIn,
  correctionOf,
  createLensReader,
  lensOf,
  toShaderLens,
  unbend,
} from "./lens";

const within = (min: number, max: number) =>
  fc.double({ min, max, noNaN: true });
const side = fc.integer({ min: 50, max: 9000 });
const photos = fc.record({ width: side, height: side });
const fraction = within(0, 1);
/** Far enough from level to see which way. */
const tilted = fc
  .tuple(within(0.01, 0.4), fc.boolean())
  .map(([much, isLess]) => (isLess ? -much : much));
type Pair = readonly [number, number];

/** Any lens that bends as much as real ones do, in the shapes they do. */
const models: fc.Arbitrary<LensModel> = fc
  .record({
    ...{ near: within(-0.1, 0.1), far: within(-0.08, 0.1) },
    ...{ red: within(-0.003, 0.003), blue: within(-0.003, 0.003) },
    dark: within(0, 0.6),
    lean: fc.tuple(within(-0.4, 0.4), within(-0.4, 0.4)),
  })
  .map(({ near, far, red, blue, dark, lean }) => ({
    lean,
    distortion: (at) => near * at ** 2 + far * at ** 4,
    red: () => red,
    blue: () => blue,
    light: (at) => 1 - dark * at ** 2,
  }));
/** The same, in a camera that was held level. */
const levelModels = models.map(({ lean: _, ...model }): LensModel => model);
const nothing: LensModel = {
  distortion: () => 0,
  ...{ red: () => 0, blue: () => 0, light: () => 1 },
};

describe("correctionOf", () => {
  it("is none for a lens that does nothing", async () => {
    await fc.assert(
      fc.property(photos, (photo) => {
        expect(correctionOf(nothing, photo)).toBeUndefined();
      }),
    );
  });

  it("fills the frame, and wastes nothing", async () => {
    await fc.assert(
      fc.property(photos, levelModels, (photo, model) => {
        const lens = correctionOf(model, photo);
        if (!lens) return;
        const edge = Array.from({ length: 101 }, (_, i) => i / 100).flatMap(
          (at) => [bend(lens, [at, 0]), bend(lens, [0, at])],
        );
        const least = Math.min(...edge.map((place) => Math.min(...place)));
        expect(least).toBeGreaterThan(-0.001);
        expect(least).toBeLessThan(0.005);
      }),
    );
  });
});

describe("bend", () => {
  it("is undone by unbend", async () => {
    await fc.assert(
      fc.property(photos, models, fraction, fraction, (photo, model, x, y) => {
        const lens = correctionOf(model, photo);
        if (!lens) return;
        const [u, v] = bend(lens, [x, y]);
        const [backX, backY] = unbend(lens, [u, v]);
        expect(backX).toBeCloseTo(x, 6);
        expect(backY).toBeCloseTo(y, 6);
      }),
    );
  });

  it("keeps the middle and directions when the camera was level", async () => {
    await fc.assert(
      fc.property(
        ...([photos, levelModels, fraction, fraction] as const),
        (photo, model, x, y) => {
          const lens = correctionOf(model, photo);
          if (!lens) return;
          const [u, v] = bend(lens, [x, y]);
          expect(bend(lens, [0.5, 0.5])).toEqual([0.5, 0.5]);
          expect((u - 0.5) * (y - 0.5)).toBeCloseTo((v - 0.5) * (x - 0.5), 9);
        },
      ),
    );
  });

  it("keeps the upper edge, and cuts off no more than it has to", async () => {
    await fc.assert(
      fc.property(photos, fc.tuple(tilted, tilted), (photo, lean) => {
        const lens = correctionOf({ ...nothing, lean }, photo);
        if (!lens) return;
        const corners = [0, 1].flatMap((x) =>
          [0, 1].map((y) => bend(lens, [x, y])),
        );
        const edges = corners.flatMap(([x, y]) => [x, y, 1 - x, 1 - y]);
        expect(Math.min(...edges)).toBeCloseTo(0, 6);
        expect(Math.min(...corners.map(([, y]) => y))).toBeCloseTo(0, 6);
      }),
    );
  });

  it("keeps lines straight, and makes walls that lean in upright", async () => {
    await fc.assert(
      fc.property(photos, fc.tuple(tilted, tilted), (photo, lean) => {
        const lens = correctionOf({ ...nothing, lean }, photo);
        if (!lens) return;
        const wall = [0, 0.5, 1].map((down) => bend(lens, [0.2, down]));
        const [[x0, y0], [x1, y1], [x2, y2]] = wall as [Pair, Pair, Pair];
        expect((x1 - x0) * (y2 - y0)).toBeCloseTo((x2 - x0) * (y1 - y0), 9);
        // Further away is smaller, so it was nearer to the middle.
        const isSmallerAbove = 0.5 - x0 < 0.5 - x2;
        expect(isSmallerAbove).toBe(lean[1] < 0);
      }),
    );
  });

  it("is the same in a shader, also for a photo on its side", async () => {
    await fc.assert(
      fc.property(photos, models, fraction, fraction, (photo, model, x, y) => {
        const lens = correctionOf(model, photo);
        let [u, v] = lens ? bend(lens, [x, y]) : [x, y];
        const upright = bendIn(toShaderLens(lens, photo), d.vec2f(x, y));
        expect(upright.x).toBeCloseTo(u, 5);
        expect(upright.y).toBeCloseTo(v, 5);
        // How the camera was held is undone in the upright photo only.
        const held = lens && { ...lens, lean: [0, 0] as const };
        if (held) [u, v] = bend(held, [x, y]);
        const { width, height } = photo;
        const sideways = toShaderLens(held, { width: height, height: width });
        const turned = bendIn(sideways, d.vec2f(y, 1 - x));
        expect(turned.x).toBeCloseTo(v, 5);
        expect(turned.y).toBeCloseTo(1 - u, 5);
      }),
    );
  });
});

describe("createLensReader", () => {
  it("puts back the light, and each color where green is", async () => {
    await fc.assert(
      fc.property(photos, models, fraction, fraction, (photo, model, x, y) => {
        const lens = toShaderLens(correctionOf(model, photo), photo);
        const distance = Math.hypot(
          (x - 0.5) * lens.shape.x,
          (y - 0.5) * lens.shape.y,
        );
        const asked: d.v2f[] = [];
        const read = createLensReader((uv) => {
          asked.push(uv);
          return d.vec4f(0.2, 0.2, 0.2, 1);
        });
        const color = read(lens, d.vec2f(x, y));
        const [green, red, blue] = asked.map((uv) =>
          Math.hypot((uv.x - 0.5) * lens.shape.x, (uv.y - 0.5) * lens.shape.y),
        );
        expect(green).toBeCloseTo(distance, 5);
        expect(red).toBeCloseTo(distance * (1 + model.red(distance)), 4);
        expect(blue).toBeCloseTo(distance * (1 + model.blue(distance)), 4);
        const linear = (value: number) => ((value + 0.055) / 1.055) ** 2.4;
        const gain = linear(color.y) / linear(0.2);
        expect(gain * model.light(distance)).toBeCloseTo(1, 1);
        expect(color.w).toBe(1);
      }),
    );
  });
});

describe("lensOf", () => {
  const photo: FramedPhoto = {
    ...{ width: 300, height: 200 },
    lens: {
      distortion: [
        [0, 0],
        [1, -0.05],
      ],
      red: [[1, 0.001]],
      blue: [[1, 0]],
      light: [
        [0, 1],
        [1, 0.6],
      ],
    },
  };
  const overlay = (lens: Record<string, number>) => ({
    modules: { lens },
    ...{ mask: { kind: "all" } as const, opacity: 1 },
  });

  it("goes by the camera until it is told not to", () => {
    const known = lensOf([], builtinPlugins, photo);
    expect(known).toBeDefined();
    expect(lensOf([overlay({})], builtinPlugins, photo)).toEqual(known);
    const off = overlay({ profile: 0 });
    expect(lensOf([off], builtinPlugins, photo)).toBeUndefined();
    const { lens: _, ...unknown } = photo;
    expect(lensOf([], builtinPlugins, unknown)).toBeUndefined();
    expect(lensOf([], [], photo)).toBeUndefined();
  });

  it("uses the lowest overlay with settings for it", () => {
    const [weak, strong] = [{ distortion: 0.2 }, { distortion: 1 }].map(
      overlay,
    );
    const only = lensOf([weak!], builtinPlugins, photo);
    expect(
      lensOf([overlay({}), weak!, strong!], builtinPlugins, photo),
    ).toEqual(only);
  });
});
